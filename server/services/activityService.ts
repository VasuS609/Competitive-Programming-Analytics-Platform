import { problemKey } from "./codeforces/cfProblem";
const { getLastNDates, safeDay } = require("../utils/dates");
const { getLeetcodeSubmissionCalendar } = require("./leetcode/lcSubmissionsCalendar");
const { fetchSubmissions } = require("./codeforces/cfTotalAccepted");
const { classifyVerdict } = require("../utils/helpers");
import type { CodeforcesSubmission } from "../types";
import { safeDate } from "../utils/dates";

type ActivityCounts = {
  submissions: number;
  acceptedSubmissions ?: number;
  acceptedProblemIds ?: string[];
  nonAcceptedSubmissions ?: number;
  nonAcceptedByTag ?: Record<string, number>;
};

type DailyActivity = Record<string, ActivityCounts>

function createActivity(
  days : number,
  daily : DailyActivity,
  acceptedAvailable = false
) {

  const dates : string[] = getLastNDates(days);

  const rows = dates.map((date) =>{
    const day = daily[date];

    return{
      date, 
      submissions: day?.submissions ?? 0,

      acceptedSubmissions : acceptedAvailable? day?.acceptedSubmissions ?? 0 : null,

      acceptedProblems : acceptedAvailable ? new Set(day?.acceptedProblemIds?? []).size : null,

      nonAcceptedSubmission : acceptedAvailable ? day?.nonAcceptedSubmissions ?? 0 : null,

      nonAcceptedByTag : acceptedAvailable? day?.nonAcceptedByTag ?? {} : null
    };
  });

  const acceptedProblemsIds = rows.flatMap((row) => daily[row.date]?.acceptedProblemIds || []);

  return{
    range: {
      days, 
      from : rows[0],
      to: rows[rows.length - 1]
    },

    submission : rows.reduce((sum, row) => sum + row.submissions, 0),

    acceptedSubmissions : acceptedAvailable? rows.reduce((sum, row) => sum + (row.acceptedSubmissions ?? 0), 0) : null,

    acceptedProblems: acceptedAvailable? new Set(acceptedProblemsIds).size : null,

    nonAcceptedSubmissions: acceptedAvailable? rows.reduce((sum, row) => sum +(row.nonAcceptedSubmission ?? 0), 0) : null
  }
}

async function getCodeforcesActivity(handle : string, days = 7){
  const submissions : CodeforcesSubmission[] = await fetchSubmissions(handle);
  const daily : DailyActivity = {}; //this will count the daily activity

  for(const submission of submissions){

    const date = safeDate(submission.creationTimeSeconds);
    if(!submission.verdict || !date) continue;

    const row : ActivityCounts = (daily[date] ??= {submissions : 0}); //if have tehn good else assign 0
    row.submissions++;

    const verdict = classifyVerdict(submission.verdict);

    if(verdict === "accepted"){
      row.acceptedSubmissions = (row.acceptedSubmissions??0 ) + 1;

      const key = problemKey(submission);

      if(key){
        if (row.acceptedProblemIds == null) {
          row.acceptedProblemIds = [];
        }

        row.acceptedProblemIds.push(key);
      }
    }
    else if (verdict === "notAccepted"){
      row.nonAcceptedSubmissions = (row.nonAcceptedSubmissions ?? 0) + 1;
      
      for(const tag of submission.problem?.tags ?? []){
        row.nonAcceptedByTag ??= {};
        row.nonAcceptedByTag[tag] = (row.nonAcceptedByTag[tag] ?? 0) + 1; 
      }
    }

  }

  return createActivity(days, daily, true);
}

async function getLeetcodeActivity(handle: string, days = 7){
  const calendar: Array<{date: string; count : number}> = await getLeetcodeSubmissionCalendar(handle, days);

  const daily : DailyActivity = Object.fromEntries(
    calendar.map(({date, count}) => [date, {submissions: count}]),
  )

  const activity = createActivity(days, daily);
  const {getLCStats} = require("./leetcode/lcService");
  const stats = await getLCStats(handle);

  const verdicts = new Map<string, boolean[]>();

  for(const submission of stats.recentSubmissionList ?? []){
    const date = safeDate(submission.timestamp);

    if(!date || !submission.statusDisplay) continue;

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