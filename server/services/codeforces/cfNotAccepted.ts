const { fetchSubmissions } = require("./cfTotalAccepted");
const { getLastNDates, safeDate, safeDay } = require("../../utils/dates");
const { classifyVerdict } = require("../../utils/helpers");
import type { CodeforcesSubmission } from "../../types";

function toSubmission(submission: CodeforcesSubmission) {

  const problem = submission.problem || {};

  return {
    id: submission.id,

    date: safeDay(submission.creationTimeSeconds ?? Number.NaN),
    time: safeDate(submission.creationTimeSeconds ?? Number.NaN),

    contestId: problem.contestId ?? null,
    index: problem.index ?? null,
    questionName: problem.name || "Unknown problem",
    rating: problem.rating ?? null,
    tags: problem.tags || [],
    verdict: submission.verdict,
    programmingLanguage: submission.programmingLanguage || null,
    problemUrl: problem.contestId
      ? `https://codeforces.com/${problem.contestId >= 100000 ? "gym" : "contest"}/${problem.contestId}/problem/${problem.index}`
      : null,
  };
  
}

async function getCFNotAcceptedSubmissions(handle: string, days = 7) {
  const dates = new Set(getLastNDates(days));

  return (await fetchSubmissions(handle))
    .filter((submission: CodeforcesSubmission) => {
      const date = safeDay(submission.creationTimeSeconds ?? Number.NaN);
      return Boolean(
        submission.problem &&
          classifyVerdict(submission.verdict) === "notAccepted" &&
          date &&
          dates.has(date),
      );
    })
    .map(toSubmission);
}

async function getCFNotAcceptedActivity(handle: string, days = 7) {
  const rows = await getCFNotAcceptedSubmissions(handle, days);
  const byDate: Record<string, { submissions: number; accepted: number; nonAccepted: number }> = {};

  for (const row of rows) {
    const entry = byDate[row.date] || { submissions: 0, accepted: 0, nonAccepted: 0 };
    entry.submissions += 1;
    entry.nonAccepted += 1;
    byDate[row.date] = entry;
  }
  return Object.entries(byDate).map(([date, entry]) => ({ date, ...entry }));
}

module.exports = { getCFNotAcceptedSubmissions, getCFNotAcceptedActivity };
