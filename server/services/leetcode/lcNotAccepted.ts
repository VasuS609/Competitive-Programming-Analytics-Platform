const { getLCStats } = require("./lcService");
const { getLastNDates, safeDate, safeDay } = require("../../utils/dates");
import type { LeetCodeSubmission } from "../../types";

type LeetCodeStats = { recentSubmissions?: LeetCodeSubmission[] };

function normalize(submission: LeetCodeSubmission) {
  const timestamp = Number(submission.timestamp);

  return {
    id: submission.id || submission.titleSlug,
    date: safeDay(submission.timestamp),
    time: safeDate(timestamp),
    contestId: null,
    index: null,
    questionName: submission.title || submission.titleSlug || "Unknown problem",
    rating: null,
    tags: [],
    verdict: submission.statusDisplay || "Not accepted",
    programmingLanguage: null,
    problemUrl: submission.titleSlug
      ? `https://leetcode.com/problems/${submission.titleSlug}/`
      : null,
  };
}

async function getLCNotAcceptedSubmissions(handle: string, days = 7) {
  const dates = new Set(getLastNDates(days));
  const stats: LeetCodeStats = await getLCStats(handle);
  return (stats.recentSubmissions || [])
    .filter(
      (submission: LeetCodeSubmission) =>
        submission.statusDisplay !== "Accepted" && dates.has(safeDay(submission.timestamp)),
    )
    .map(normalize);
}

async function getLCNotAcceptedActivity(handle: string, days = 7) {
  const rows = await getLCNotAcceptedSubmissions(handle, days);
  const daily: Record<string, { submissions: number; accepted: number; nonAccepted: number }> = {};
  for (const row of rows) {
    if (!row.date) continue;
    const entry = daily[row.date] || { submissions: 0, accepted: 0, nonAccepted: 0 };
    entry.submissions += 1;
    entry.nonAccepted += 1;
    daily[row.date] = entry;
  }
  return Object.entries(daily).map(([date, row]) => ({ date, ...row }));
}

module.exports = { getLCNotAcceptedSubmissions, getLCNotAcceptedActivity };
