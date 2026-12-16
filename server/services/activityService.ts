import { problemKey } from "./codeforces/cfProblem";
const { getLastNDates, safeDay } = require("../utils/dates");
const { getLeetcodeSubmissionCalendar } = require("./leetcode/lcSubmissionsCalendar");
const { fetchSubmissions } = require("./codeforces/cfTotalAccepted");
const { classifyVerdict } = require("../utils/helpers");
import type { CodeforcesSubmission } from "../types";

type ActivityCounts = {
  submissions: number;
  acceptedSubmissions?: number;
  acceptedProblemIds?: string[];
  nonAcceptedSubmissions?: number;
  nonAcceptedByTag?: Record<string, number>;
};

type DailyActivity = Record<string, ActivityCounts>;

function createActivity(days: number, daily: DailyActivity, acceptedAvailable = false) {
  const dates: string[] = getLastNDates(days);

  const rows = dates.map((date) => ({
    date,
    submissions: daily[date]?.submissions || 0,
    acceptedSubmissions: acceptedAvailable ? daily[date]?.acceptedSubmissions || 0 : null,
    acceptedProblems: acceptedAvailable
      ? new Set(daily[date]?.acceptedProblemIds || []).size
      : null,
    nonAcceptedSubmissions: acceptedAvailable ? daily[date]?.nonAcceptedSubmissions || 0 : null,
    nonAcceptedByTag: acceptedAvailable ? daily[date]?.nonAcceptedByTag || {} : null,
  }));

  const acceptedProblemIds = rows.flatMap((row) => daily[row.date]?.acceptedProblemIds || []);

  return {

    range: { days, from: dates[0], to: dates[dates.length - 1] },
    totals: {
      submissions: rows.reduce((sum, row) => sum + row.submissions, 0),
      acceptedSubmissions: acceptedAvailable
        ? rows.reduce((sum, row) => sum + (row.acceptedSubmissions ?? 0), 0)
        : null,
      acceptedProblems: acceptedAvailable ? new Set(acceptedProblemIds).size : null,
      nonAcceptedSubmissions: acceptedAvailable
        ? rows.reduce((sum, row) => sum + (row.nonAcceptedSubmissions ?? 0), 0)
        : null,
    },
    daily: rows,

  };
}

async function getCodeforcesActivity(handle: string, days = 7) {
  const submissions: CodeforcesSubmission[] = await fetchSubmissions(handle);
  const daily: DailyActivity = {};

  submissions.forEach((submission) => {

    const problem = submission.problem;
    if (!problem || !submission.creationTimeSeconds) return;
    
    const verdict = classifyVerdict(submission.verdict);
    if (verdict === "ignored") return;

    const date = safeDay(submission.creationTimeSeconds ?? Number.NaN);
    if (!date) return;
    if (!daily[date]) {
      daily[date] = {
        submissions: 0,
        acceptedSubmissions: 0,
        acceptedProblemIds: [],
        nonAcceptedSubmissions: 0,
        nonAcceptedByTag: {},
      };
    }

    daily[date].submissions += 1;

    if (verdict === "accepted") {
      const row = daily[date];
      row.acceptedSubmissions = (row.acceptedSubmissions ?? 0) + 1;
      const key = problemKey(submission);
      if (key) (row.acceptedProblemIds ??= []).push(key);
    } else {
      const row = daily[date];
      row.nonAcceptedSubmissions = (row.nonAcceptedSubmissions ?? 0) + 1;
      for (const tag of problem.tags || []) {
        row.nonAcceptedByTag ??= {};
        row.nonAcceptedByTag[tag] = (row.nonAcceptedByTag[tag] || 0) + 1;
      }
    }
  });

  return createActivity(days, daily, true);
}

async function getLeetcodeActivity(handle: string, days = 7) {
  const calendar: Array<{ date: string; count: number }> = await getLeetcodeSubmissionCalendar(
    handle,
    days,
  );

  const daily: DailyActivity = Object.fromEntries(
    calendar.map(({ date, count }) => [date, { submissions: count }]),
  );
  
  const activity = createActivity(days, daily);
  const { getLCStats } = require("./leetcode/lcService");
  const stats = await getLCStats(handle);
  const verdicts = new Map<string, boolean[]>();
  for (const submission of stats.recentSubmissionList ?? []) {
    const date = safeDay(submission.timestamp);
    if (!date || !submission.statusDisplay) continue;
    const day = verdicts.get(date) ?? [];
    day.push(submission.statusDisplay === "Accepted");
    verdicts.set(date, day);
  }
  for (const row of activity.daily) {
    const recorded = verdicts.get(row.date);
    if ((recorded?.length ?? 0) !== row.submissions) continue;
    row.acceptedSubmissions = (recorded ?? []).filter(Boolean).length;
    row.nonAcceptedSubmissions = row.submissions - row.acceptedSubmissions;
  }
  return activity;
}

async function getGithubActivity(handle: string, days = 7) {
  const { getGithubPushHistory } = require("./github/githubService");
  const { counts, from }: { counts: Record<string, number>; from: string } =
    await getGithubPushHistory(handle);
  const daily: DailyActivity = {};

  for (const [date, count] of Object.entries(counts)) {
    if (count > 0) daily[date] = { submissions: count };
  }
  const activity = createActivity(days, daily);
  return {
    ...activity,
    availableFrom: from,
    daily: activity.daily.filter((row) => row.date >= from || row.submissions > 0),
  };
}

module.exports = { getCodeforcesActivity, getLeetcodeActivity, getGithubActivity, createActivity };
