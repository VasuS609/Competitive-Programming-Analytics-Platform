import { createTtlCache } from "../../utils/ttlCache";
import { safeDay } from "../../utils/dates";
import type { Platform } from "../../types";
import { getFirstSolves } from "../codeforces/cfProblem";
import { leetcodeHistory } from "../leetcode/lcHistory";
import { githubHistory } from "../github/githubHistory";
import { fetchSubmissions } from "../codeforces/cfTotalAccepted";
import { countSubmissions } from "../codeforces/cfSubmissionsCalendar";

export type History = {
  counts: Record<string, number>;
  unit: "submissions" | "pushes" | "contributions";
  from?: string;
  note?: string;
  solves?: { name: string; rating?: number; difficulty?: string | null; daily?: boolean }[];
};

async function codeforcesHistory(handle: string, today: string): Promise<History> {
  const rows = await fetchSubmissions(handle);
  const counts = countSubmissions(rows);
  const solves = [...getFirstSolves(rows).values()]
    .filter(row => safeDay(row.creationTimeSeconds) === today)
    .map(({ problem }) => ({ name: problem?.name ?? "Untitled", rating: problem?.rating }));

  return { counts, solves, unit: "submissions" };
}

const cache = createTtlCache<History>({ shouldCache: result => !result.note });

export function invalidateHistory(platform: string, handle: string) {
  const prefix = platform + ":" + handle.toLowerCase() + ":";
  cache.invalidate(key => key.startsWith(prefix));
}

export function getHistory(platform: Platform, handle: string, authorized: boolean) {
  const today = new Date().toISOString().slice(0, 10);
  const token = platform === "github" && authorized ? process.env.GITHUB_TOKEN?.trim() : undefined;

  const key = [platform, handle.toLowerCase(), today, Boolean(token)].join(":");

  return cache.get(key, () => {
    if (platform === "github") return githubHistory(handle, token);
    if (platform === "leetcode") return leetcodeHistory(handle, today);
    return codeforcesHistory(handle, today);
  });
}
