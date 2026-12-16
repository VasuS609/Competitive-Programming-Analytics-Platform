import { getFirstSolves, solvedProblem } from "./cfProblem";
import type { RefreshOptions } from "../../utils/ttlCache";
import { createTtlCache } from "../../utils/ttlCache";
import { fetchJson } from "../../utils/httpClient";
import type { CodeforcesSubmission } from "../../types";
import { isRecord } from "../../types";
import { safeDate } from "../../utils/dates";
const { fetchSubmissions, getCFAcceptedActivity } = require("./cfTotalAccepted");
const { handleKey, classifyVerdict } = require("../../utils/helpers");

const { codeforcesJourney } = require("../journey");

const statsCache = createTtlCache();

type CFResponse<T> = { status: string; result: T[]; comment?: string };
type CFProfile = { handle: string; rank?: string; rating?: number };

function validateCFResponse(body: unknown): void {

  if (!isRecord(body) || body.status !== "OK" || !Array.isArray(body.result)) {
    const comment = (isRecord(body) && typeof body.comment === "string") ? body.comment : undefined;
    throw Object.assign(new Error(comment || "Codeforces API error"), { status: 502 });
  }

}

async function fetchCFJson<T>(url: string): Promise<CFResponse<T>> {

  return fetchJson<CFResponse<T>>(url, { validate: validateCFResponse });
}

// All dates are stored and returned as UTC (YYYY-MM-DD).
function buildSolveActivity(firstSolves: Map<string, CodeforcesSubmission>) {
  const daily: Record<string, number> = {};

  for (const submission of firstSolves.values()) {
    const date = safeDate(submission.creationTimeSeconds ?? Number.NaN);
    if (!date) continue;
    daily[date] = (daily[date] || 0) + 1;
  }

  return {
    daily: Object.entries(daily).map(([date, solved]) => ({ date, solved })),
    summary: { total: firstSolves.size },
  };
}

function analyzeWeakTopics(submissions: CodeforcesSubmission[]) {
  const stats: Record<string, { tag: string; failed: number }> = {};

  for (const submission of submissions) {
    if (!submission.problem || classifyVerdict(submission.verdict) !== "notAccepted") continue;
    for (const tag of submission.problem.tags || []) {
      const row = stats[tag] || (stats[tag] = { tag, failed: 0 });
      row.failed += 1;
    }
  }
  return { weakTopics: Object.values(stats).sort((a, b) => b.failed - a.failed) };
}

async function getRawData(handle: string, { forceRefresh = false }: RefreshOptions = {}) {
  const h = encodeURIComponent(handle);

  const [submissions, info] = await Promise.all([
    fetchSubmissions(handle, { forceRefresh }),
    fetchCFJson(`https://codeforces.com/api/user.info?handles=${h}`),
  ]);

  return { submissions, profile: info.result[0] as CFProfile };
}

async function fetchFromCF(handle: string, opts: RefreshOptions = {}) {
  const { submissions, profile } = await getRawData(handle, opts);
  const firstSolves = getFirstSolves(submissions);

  const problems = Array.from(
    firstSolves,
    solvedProblem)
    .sort(
    (a, b) => (b.solvedAt ?? "").localeCompare(a.solvedAt ?? "") || a.name.localeCompare(b.name),
  );

  return {
    username: profile.handle,
    rank: profile.rank || "Unrated",
    rating: profile.rating || 0,
    problemSolved: firstSolves.size,
    problems,
    solveActivity: buildSolveActivity(firstSolves),
    weakTopics: analyzeWeakTopics(submissions),
    journey: codeforcesJourney(submissions, firstSolves),
  };
}

function getCFStats(handle: string, options?: RefreshOptions) {
  return statsCache.get(handleKey(handle), () => fetchFromCF(handle.trim(), options), options);
}

module.exports = getCFStats;
module.exports.getCFStats = getCFStats;
module.exports.getCFAcceptedActivity = getCFAcceptedActivity;
