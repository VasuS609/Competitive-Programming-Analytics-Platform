const { toUTCDateString, getLastNDates } = require("../../utils/dates");
import type { LeetCode as LCClient } from "leetcode-query";
import type { LeetCodeSubmission } from "../../types";
import { isRecord } from "../../types";

const LIKELY_CAP = 20;
const RECENT_AC_QUERY = `query recentAcSubmissions($username: String!, $limit: Int!) {
  recentAcSubmissionList(username: $username, limit: $limit) { titleSlug timestamp }
}`;

function nextDay(date: string): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

function buildLeetcodeDaily(
  calendar: Record<string, unknown> | null,
  acList: LeetCodeSubmission[] | null,
  days: number,
) {
  const dates: string[] = getLastNDates(days);
  const totals: Record<string, number> = {};
  Object.entries(calendar || {}).forEach(([timestamp, count]) => {
    const date = toUTCDateString(Number(timestamp) * 1000);
    if (date) totals[date] = (totals[date] || 0) + (Number(count) || 0);
  });
  const acceptedByDate: Record<string, number> = {};
  let oldest: string | null = null;
  for (const submission of acList || []) {
    const date = toUTCDateString(Number(submission.timestamp) * 1000);
    if (!date) continue;
    acceptedByDate[date] = (acceptedByDate[date] || 0) + 1;
    if (!oldest || date < oldest) oldest = date;
  }
  const truncated = (acList || []).length >= LIKELY_CAP;
  const coverageStart = truncated && oldest ? nextDay(oldest) : (dates[0] ?? "");
  return dates.flatMap((date) => {
    const total = totals[date] || 0;
    const covered = date >= coverageStart;
    const accepted = covered ? acceptedByDate[date] || 0 : 0;
    const submissions = Math.max(total, accepted);
    return submissions
      ? [{ date, submissions, accepted, nonAccepted: covered ? submissions - accepted : 0 }]
      : [];
  });
}

let client: LCClient | null = null;
async function getLeetcodeDailyStats(handle: string, days = 7) {
  const { LeetCode } = require("leetcode-query");
  const { getLCStats } = require("./lcService");
  const activeClient: LCClient = client ?? new LeetCode();
  client = activeClient;
  const stats: {
    recentSubmissionList?: LeetCodeSubmission[] | null;
    submissionCalendar?: string | Record<string, unknown> | null;
  } = await getLCStats(handle);
  let acList: LeetCodeSubmission[];
  try {
    const response: unknown = await activeClient.graphql({
      query: RECENT_AC_QUERY,
      variables: { username: handle, limit: 100 },
    });
    const data = isRecord(response) && isRecord(response.data) ? response.data : {};
    acList = Array.isArray(data.recentAcSubmissionList)
      ? (data.recentAcSubmissionList as LeetCodeSubmission[])
      : [];
  } catch {
    acList = (stats.recentSubmissionList || []).filter(
      (submission) => submission.statusDisplay === "Accepted",
    );
  }
  const parsedCalendar: unknown =
    typeof stats.submissionCalendar === "string"
      ? JSON.parse(stats.submissionCalendar || "{}")
      : stats.submissionCalendar || {};
  const calendar = isRecord(parsedCalendar) ? parsedCalendar : {};
  return buildLeetcodeDaily(calendar, acList, days);
}

module.exports = { buildLeetcodeDaily, getLeetcodeDailyStats };
