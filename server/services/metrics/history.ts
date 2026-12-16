import { createTtlCache } from "../../utils/ttlCache";
import { safeDay } from "../../utils/dates";
import type { CodeforcesSubmission, Platform } from "../../types";
import { getFirstSolves } from "../codeforces/cfProblem";
import { leetcodeHistory } from "../leetcode/lcHistory";
import { githubHistory } from "../github/githubHistory";
const { fetchSubmissions } = require("../codeforces/cfTotalAccepted");

export type History = {
  counts: Record<string, number>;
  unit: "submissions" | "pushes" | "contributions";
  from?: string;
  note?: string;
  solves?: { name: string; rating?: number; difficulty?: string | null; daily?: boolean }[];
};

async function codeforcesHistory(handle: string, today: string): Promise<History> {

  const rows: CodeforcesSubmission[] = await fetchSubmissions(handle);
  const counts: History["counts"] = {};

  for (const row of rows) {
    const day = safeDay(row.creationTimeSeconds);
    if (day) counts[day] = (counts[day] ?? 0) + 1;
  }
  
  const solves = [...getFirstSolves(rows).values()]
    .filter(row => safeDay(row.creationTimeSeconds) === today)
    .map(({ problem }) => ({ name: problem?.name ?? "Untitled", rating: problem?.rating }));
  
    return { counts, solves, unit: "submissions" };
}

const cache = createTtlCache<History>({ shouldCache: result => !result.note });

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
