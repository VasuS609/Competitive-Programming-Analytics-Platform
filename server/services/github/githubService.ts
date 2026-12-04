import type { RefreshOptions } from "../../utils/ttlCache";
import { createTtlCache } from "../../utils/ttlCache";
import { isRecord } from "../../types";
const { fetchJson } = require("../../utils/httpClient");
const { getLastNDates, toUTCDateString } = require("../../utils/dates");

const { githubJourney } = require("../journey");

const API_BASE = "https://api.github.com";

const GITHUB_HEADERS = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
};

const { handleKey } = require("../../utils/helpers");
type GithubRepository = {
  id: number;
  name: string;
  full_name?: string;
  html_url?: string;
  description?: string | null;
  language?: string | null;
  stargazers_count?: number;
  forks_count?: number;
  updated_at?: string;
  created_at?: string;
};
type GithubProfile = {
  login?: string;
  name?: string | null;
  avatar_url?: string;
  bio?: string | null;
  followers?: number;
  following?: number;
  public_repos?: number;
  created_at?: string;
};
type GithubEvent = { id?: string | number; created_at: string; type: string };
type PushHistory = { counts: Record<string, number>; from: string };
type GithubStats = {
  journey: unknown[];
  username: string;
  handle: string;
  name: string;
  avatar?: string;
  bio?: string | null;
  followers: number;
  following: number;
  publicRepos: number;
  repositories: Array<Record<string, unknown>>;
  totalPushes: number;
  pushesByDay: Record<string, number>;
};
const statsCache = createTtlCache<GithubStats>();
const pushCache = createTtlCache<PushHistory>();
const MAX_EVENT_PAGES = 3;

async function fetchGithub(path: string): Promise<unknown> {
  return fetchJson(`${API_BASE}${path}`, { headers: GITHUB_HEADERS });
}

async function fetchRepositories(userPath: string): Promise<GithubRepository[]> {
  const repositories = new Map<number, GithubRepository>();
  for (let page = 1; ; page += 1) {
    const suffix = page === 1 ? "" : `&page=${page}`;
    const response = await fetchGithub(`${userPath}/repos?per_page=100&sort=updated${suffix}`);
    if (!Array.isArray(response)) throw new Error("Invalid GitHub repositories response");
    const previousSize = repositories.size;
    for (const row of response) {
      if (!isRecord(row) || typeof row.id !== "number" || typeof row.name !== "string") continue;
      repositories.set(row.id, row as unknown as GithubRepository);
    }
    if (response.length < 100 || repositories.size === previousSize)
      return [...repositories.values()];
  }
}

function getGithubPushHistory(handle: string, options?: RefreshOptions): Promise<PushHistory> {
  return pushCache.get(
    handleKey(handle),
    async () => {
      const counts: Record<string, number> = {};
      const seen = new Set<string | number>();
      let oldestEvent: string | null = null;
      let eventCount = 0;

      for (let page = 1; page <= MAX_EVENT_PAGES; page += 1) {
        const response = await fetchGithub(
          `/users/${encodeURIComponent(handle)}/events/public?per_page=100&page=${page}`,
        );

        if (!Array.isArray(response)) throw new Error("Invalid GitHub events response");
        eventCount += response.length;
        const events = response.filter(
          (event): event is GithubEvent =>
            isRecord(event) &&
            typeof event.created_at === "string" &&
            typeof event.type === "string",
        );

        for (const event of events) {
          const date = toUTCDateString(event.created_at);
          if (!date) continue;
          if (!oldestEvent || date < oldestEvent) oldestEvent = date;
          if (event.id != null && seen.has(event.id)) continue;
          if (event.id != null) seen.add(event.id);
          if (event.type !== "PushEvent") continue;
          if (date) counts[date] = (counts[date] || 0) + 1;
        }

        if (response.length < 100) break;
      }
      let from = getLastNDates(30)[0] ?? "";
      if (eventCount >= MAX_EVENT_PAGES * 100 && oldestEvent) {
        const afterOldest = new Date(oldestEvent + "T00:00:00Z");
        afterOldest.setUTCDate(afterOldest.getUTCDate() + 1);
        const nextDay = toUTCDateString(afterOldest);
        if (nextDay && nextDay > from) from = nextDay;
      }
      return { counts, from };
    },
    options,
  );
}

async function getGithubDailyPushes(
  handle: string,
  options?: RefreshOptions,
): Promise<Record<string, number>> {
  return (await getGithubPushHistory(handle, options)).counts;
}

async function getGithubData(handle: string, options?: RefreshOptions): Promise<GithubStats> {
  const userPath = `/users/${encodeURIComponent(handle)}`;

  const [rawProfile, repositories, counts] = await Promise.all([
    fetchGithub(userPath),
    fetchRepositories(userPath),
    getGithubDailyPushes(handle, options),
  ]);
  const profile: GithubProfile = isRecord(rawProfile) ? (rawProfile as GithubProfile) : {};

  const pushesByDay: Record<string, number> = Object.fromEntries(
    getLastNDates(30).map((date: string) => [date, counts[date] || 0]),
  );
  const totalPushes = Object.values(pushesByDay).reduce((total, count) => total + count, 0);

  const normalizedRepositories = (Array.isArray(repositories) ? repositories : []).map((repo) => ({
    id: repo.id,
    name: repo.full_name || repo.name,
    url: repo.html_url,
    description: repo.description,
    language: repo.language || "Unknown",
    stars: repo.stargazers_count || 0,
    forks: repo.forks_count || 0,
    updatedAt: repo.updated_at,
  }));

  const repoRows = Array.isArray(repositories) ? repositories : [];
  const complete =
    Number.isInteger(profile.public_repos) && repoRows.length === profile.public_repos;
  let oldest;
  if (!complete && repoRows.length) {
    // The detail table uses most recently updated repositories. A separate sorted
    // request finds the oldest visible one even if it falls outside that page.
    try {
      const result = await fetchGithub(
        userPath + "/repos?type=owner&sort=created&direction=asc&per_page=1",
      );
      oldest =
        Array.isArray(result) && isRecord(result[0])
          ? (result[0] as unknown as GithubRepository)
          : null;
    } catch {
      // Other dated records remain usable when this optional lookup fails.
      oldest = null;
    }
  }

  const data = {
    journey: githubJourney(profile, repoRows, complete, oldest),
    username: profile.login || handle,
    handle: profile.login || handle,
    name: profile.name || profile.login || handle,
    avatar: profile.avatar_url,
    bio: profile.bio,
    followers: profile.followers || 0,
    following: profile.following || 0,
    publicRepos: profile.public_repos || normalizedRepositories.length,
    repositories: normalizedRepositories,
    totalPushes,
    pushesByDay,
  };

  return data;
}

function getGithubStats(handle: string, options?: RefreshOptions): Promise<GithubStats> {
  return statsCache.get(handleKey(handle), () => getGithubData(handle, options), options);
}

async function getGithubSubmissionCalendar(handle: string, days = 7) {
  const counts = await getGithubDailyPushes(handle);

  return getLastNDates(days).map((date: string) => ({
    date,
    count: counts[date] || 0,
  }));
}

module.exports = {
  getGithubStats,
  getGithubSubmissionCalendar,
  getGithubDailyPushes,
  getGithubPushHistory,
};
