const { fetchJson } = require("../../utils/httpClient");
const { handleKey } = require("../../utils/helpers");
const { safeDay } = require("../../utils/dates");
const { github } = require("../metrics/config");
import { createTtlCache } from "../../utils/ttlCache";
import type { DateRange } from "../../types";
import { isRecord } from "../../types";

type ContributionType = "openedPR" | "review" | "issue";
type Contribution = {
  date: string;
  type: "commit" | ContributionType;
  count?: number;
  repository?: string;
};
type QueryVariables = { login: string; from: string; to: string; first: number; after?: string };
type GithubPage<T> = { nodes: T[]; pageInfo: { hasNextPage: boolean; endCursor?: string | null } };
type CommitNode = { occurredAt: string; commitCount: number };
type CommitGroup = { repository: { id: string }; contributions: GithubPage<CommitNode> };
type ContributionNode = { occurredAt: string; item?: { id: string; repository?: { id: string } } };
type ContributionCollection = {
  restrictedContributionsCount: number;
  totalRepositoriesWithContributedCommits: number;
  totalCommitContributions: number;
  commitContributionsByRepository: CommitGroup[];
  [key: string]: unknown;
};
type CommitRead = { rows: Contribution[]; limits: string[] };
type ContributionResult = { rows: Contribution[]; complete: boolean; reason: string };

const connections: Record<ContributionType, [string, string]> = {
  openedPR: ["pullRequestContributions", "pullRequest"],
  review: ["pullRequestReviewContributions", "pullRequest"],
  issue: ["issueContributions", "issue"],
};

const pageInfo = "pageInfo { hasNextPage endCursor }";

function connectionField(type: ContributionType, after = ""): string {
  const [field, item] = connections[type];
  return `${type}: ${field}(first: $first${after}) {
    nodes { occurredAt item: ${item} { id repository { id } } }
    ${pageInfo}
  }`;
}

async function queryCollection(
  token: string,
  variables: QueryVariables,
  fields: string,
  paging = false,
): Promise<ContributionCollection> {
  const query = `query Progress($login: String!, $from: DateTime!, $to: DateTime!, $first: Int!${paging ? ", $after: String!" : ""}) {
    user(login: $login) { contributionsCollection(from: $from, to: $to) { ${fields} } }
  }`;
  const rawResponse: unknown = await fetchJson("https://api.github.com/graphql", {
    method: "POST",
    retry: true,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const response = isRecord(rawResponse) ? rawResponse : {};
  const data = isRecord(response.data) ? response.data : {};
  const user = isRecord(data.user) ? data.user : {};
  const collection = user.contributionsCollection;
  if ((Array.isArray(response.errors) && response.errors.length > 0) || !isRecord(collection)) {
    throw new Error("GitHub contribution query failed");
  }
  return collection as ContributionCollection;
}

function contributionDay(node: { occurredAt: string }): string {
  const day = safeDay(Date.parse(node?.occurredAt) / 1000);
  if (!day) throw new Error("Invalid GitHub contribution date");
  return day;
}

function checkPage<T>(page: unknown): asserts page is GithubPage<T> {
  if (
    !isRecord(page) ||
    !Array.isArray(page.nodes) ||
    !isRecord(page.pageInfo) ||
    typeof page.pageInfo.hasNextPage !== "boolean"
  ) {
    throw new Error("Invalid GitHub contribution page");
  }
}

const commitFields = `
    restrictedContributionsCount totalRepositoriesWithContributedCommits totalCommitContributions
    commitContributionsByRepository(maxRepositories: ${github.maxRepositories}) {
      repository { id }
      contributions(first: $first) { nodes { occurredAt commitCount } ${pageInfo} }
    }
`;

function readCommits(data: ContributionCollection): CommitRead {
  const groups = data.commitContributionsByRepository;

  if (
    !Array.isArray(groups) ||
    ![
      data.totalCommitContributions,
      data.restrictedContributionsCount,
      data.totalRepositoriesWithContributedCommits,
    ].every((value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0)
  ) {
    throw new Error("Invalid GitHub contribution totals");
  }

  const rows: Contribution[] = [];
  const limits: string[] = [];
  const seen = new Set<string>();

  let commits = 0;
  for (const rawGroup of groups) {
    if (!isRecord(rawGroup) || !isRecord(rawGroup.repository))
      throw new Error("Invalid GitHub contribution group");
    const group = rawGroup as unknown as CommitGroup;
    checkPage(group.contributions);

    if (group.contributions.pageInfo.hasNextPage) limits.push("Commit detail was truncated.");
    for (const node of group.contributions.nodes) {
      if (
        !Number.isSafeInteger(node?.commitCount) ||
        node.commitCount < 0 ||
        !group.repository?.id
      ) {
        throw new Error("Invalid GitHub commit contribution");
      }
      const date = contributionDay(node);
      const key = `${group.repository.id}:${node.occurredAt}`;
      if (seen.has(key)) continue;
      seen.add(key);
      commits += node.commitCount;
      rows.push({ date, type: "commit", count: node.commitCount, repository: group.repository.id });
    }
  }
  if (
    groups.length < data.totalRepositoriesWithContributedCommits ||
    commits < data.totalCommitContributions
  ) {
    limits.push("Some commit contributions were outside the returned repository groups.");
  }
  return { rows, limits };
}

async function expandCommits(
  initial: ContributionCollection,
  variables: QueryVariables,
  token: string,
  budget: { remaining: number },
): Promise<CommitRead> {
  const current = readCommits(initial);
  const from = Date.parse(variables.from.slice(0, 10) + "T00:00:00Z");
  const to = Date.parse(variables.to.slice(0, 10) + "T00:00:00Z");
  const dayMs = 86400000;
  if (!current.limits.length || from >= to || budget.remaining < 2) return current;

  // Nested cursors belong to individual repositories, so query disjoint UTC ranges.
  budget.remaining -= 2;
  const middle = from + Math.floor((to - from) / dayMs / 2) * dayMs;
  const leftVariables = { ...variables, to: new Date(middle + dayMs - 1).toISOString() };
  const rightVariables = { ...variables, from: new Date(middle + dayMs).toISOString() };
  try {
    const left = await queryCollection(token, leftVariables, commitFields);
    const right = await queryCollection(token, rightVariables, commitFields);
    const first: CommitRead = await expandCommits(left, leftVariables, token, budget);
    const second: CommitRead = await expandCommits(right, rightVariables, token, budget);
    const rows: Contribution[] = [...first.rows, ...second.rows];
    if (
      rows.reduce((sum, row) => sum + (row.count ?? 0), 0) <
      current.rows.reduce((sum, row) => sum + (row.count ?? 0), 0)
    ) {
      return current;
    }
    return { rows, limits: [...first.limits, ...second.limits] };
  } catch {
    current.limits.push("Additional commit detail could not be loaded.");
    return current;
  }
}

async function fetchContributions(
  handle: string,
  range: DateRange,
  token: string,
): Promise<ContributionResult> {
  const variables = {
    login: handle,
    from: range.from + "T00:00:00Z",
    to: range.to + "T23:59:59.999Z",
    first: github.pageSize,
  };
  const fields =
    commitFields +
    (Object.keys(connections) as ContributionType[])
      .map((type) => connectionField(type))
      .join("\n");
  const data = await queryCollection(token, variables, fields);
  const { rows, limits } = await expandCommits(data, variables, token, { remaining: 6 });
  if (data.restrictedContributionsCount)
    limits.push("Private contribution details are unavailable.");

  for (const type of Object.keys(connections) as ContributionType[]) {
    let page: unknown = data[type];
    const cursors = new Set<string>();
    const seen = new Set<string>();
    while (true) {
      checkPage(page);
      const currentPage = page as GithubPage<ContributionNode>;
      for (const node of currentPage.nodes) {
        if (!node?.item?.id || !node.item.repository?.id)
          throw new Error("Invalid GitHub contribution");
        if (seen.has(node.item.id)) continue;
        seen.add(node.item.id);
        rows.push({ date: contributionDay(node), type, repository: node.item.repository.id });
      }
      if (!currentPage.pageInfo.hasNextPage) break;
      const after = currentPage.pageInfo.endCursor;
      if (!after || cursors.has(after)) throw new Error("Invalid GitHub pagination cursor");
      cursors.add(after);
      const next = await queryCollection(
        token,
        { ...variables, after },
        connectionField(type, ", after: $after"),
        true,
      );
      page = next[type];
    }
  }
  return { rows, complete: !limits.length, reason: [...new Set(limits)].join(" ") };
}

let cache = createTtlCache<ContributionResult>();
let cacheToken: string | undefined;
function getGithubContributions(handle: string, range: DateRange): Promise<ContributionResult> {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) throw new Error("GitHub token unavailable");
  if (cacheToken !== token) {
    cache = createTtlCache<ContributionResult>();
    cacheToken = token;
  }
  const login = handle.trim();
  const key = JSON.stringify([handleKey(login), range.from, range.to]);
  return cache.get(key, () => fetchContributions(login, range, token));
}

module.exports = { getGithubContributions };
