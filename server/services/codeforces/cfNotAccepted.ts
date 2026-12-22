import { toSubmission } from "./cfProblem";
const { fetchSubmissions } = require("./cfTotalAccepted");
const { getLastNDates, safeDay } = require("../../utils/dates");
const { classifyVerdict } = require("../../utils/helpers");
import type { CodeforcesSubmission } from "../../types";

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
    if (!row.date) continue;
    const entry = byDate[row.date] || { submissions: 0, accepted: 0, nonAccepted: 0 };
    entry.submissions += 1;
    entry.nonAccepted += 1;
    byDate[row.date] = entry;
  }
  return Object.entries(byDate).map(([date, entry]) => ({ date, ...entry }));
}



module.exports = { getCFNotAcceptedSubmissions, getCFNotAcceptedActivity };
