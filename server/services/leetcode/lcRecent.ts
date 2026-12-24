import type { LeetCodeSubmission } from "../../types";
import { errorDetails, isRecord } from "../../types";
import { safeDate } from "../../utils/dates";
import { withLCClient } from "./lcClient";

export type RecentSubmission = LeetCodeSubmission & { titleSlug: string; title: string };
const problemDifficultyCache = new Map<string, string>();

const RECENT_AC_QUERY = `query recentAcSubmissions($username: String!, $limit: Int!) {

  matchedUser(username: $username) {
    submitStatsGlobal { acSubmissionNum { difficulty count } }
  }
  recentAcSubmissionList(username: $username, limit: $limit) {
    id
    title
    titleSlug
    timestamp
  }
}`;

async function fetchProblemDifficulties(slugs: string[]): Promise<Map<string, string | null>> {
  const uncachedSlugs = [...new Set(slugs)].filter(
    (slug) => slug && !problemDifficultyCache.has(slug),
  );

  for (let offset = 0; offset < uncachedSlugs.length; offset += 10) {
    const batch = uncachedSlugs.slice(offset, offset + 10);
    const variables: Record<string, unknown> = {};
    const variableDefinitions = batch.map((slug: string, index: number) => {
      variables[`slug${index}`] = slug;
      return `$slug${index}: String!`;
    });
    const questions = batch.map(
      (_, index) => `problem${index}: question(titleSlug: $slug${index}) { difficulty }`,
    );

    try {
      const response = await withLCClient((client) =>
        client.graphql({
          query: `query problemDifficulties(${variableDefinitions.join(", ")}) { ${questions.join(" ")} }`,
          variables,
        }),
      );

      batch.forEach((slug, index) => {
        const data = isRecord(response) && isRecord(response.data) ? response.data : {};
        const rawProblem = data[`problem${index}`];
        const problem = isRecord(rawProblem) ? rawProblem : {};
        const difficulty = problem.difficulty;
        if (typeof difficulty === "string" && ["Easy", "Medium", "Hard"].includes(difficulty)) {
          problemDifficultyCache.set(slug, difficulty);
        }
      });
    } catch (error) {
      console.warn("leetcode problem difficulty lookup unavailable:", errorDetails(error).message);
    }
  }

  return new Map(slugs.map((slug) => [slug, problemDifficultyCache.get(slug) ?? null]));
}

export async function fetchRecentAccepted(
  handle: string,
  submissions: RecentSubmission[] | null,
) {
  let globalStats: unknown;
  let accepted: RecentSubmission[] = [];

  try {

    const res = await withLCClient((client) =>
      client.graphql({
        query: RECENT_AC_QUERY,
        variables: { username: handle, limit: 50 },
      }),
    );

    const data = isRecord(res) && isRecord(res.data) ? res.data : {};
    
    if (isRecord(data.matchedUser)) globalStats = data.matchedUser.submitStatsGlobal;
    accepted = Array.isArray(data.recentAcSubmissionList)
      ? (data.recentAcSubmissionList as RecentSubmission[])
      : [];
  
    } catch (error) {
  
      console.warn(
      "leetcode recent AC list unavailable for",
      handle,
      "-",
      errorDetails(error).message,
  
    );
  }

  // The accepted-only feed can reach further back than the mixed submission feed.
  const combined = [...(submissions ?? [])];
  const seen = new Set(

    combined.filter((row) => row.statusDisplay === "Accepted").map((row) => `${row.titleSlug}:${row.timestamp}`),
  );


  for (const row of accepted) {

    if (!row?.titleSlug) continue;
    const key = `${row.titleSlug}:${row.timestamp}`;
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push({ ...row, statusDisplay: "Accepted" });


  }
  combined.sort((a, b) => Number(b.timestamp) - Number(a.timestamp));

  const unique = new Map<
    string,
    { id: string; name: string; rating: null; url: string; solvedAt: string | null }
  >();
  for (const submission of combined) {

    if (submission.statusDisplay !== "Accepted") continue;
    
    if (submission.titleSlug && !unique.has(submission.titleSlug)) {
      unique.set(submission.titleSlug, {
        id: submission.titleSlug,
        name: submission.title || submission.titleSlug,
        solvedAt: safeDate(submission.timestamp),
        rating: null,
        url: `https://leetcode.com/problems/${submission.titleSlug}/`,
      });
    }

  }
  const problems = [...unique.values()];
  const difficulties = await fetchProblemDifficulties(problems.map(({ id }) => id));

  return {
    globalStats,
    submissions: combined,
    problems: problems.map((problem) => ({
      ...problem,
      difficulty: difficulties.get(problem.id),
    })),
  };
}
