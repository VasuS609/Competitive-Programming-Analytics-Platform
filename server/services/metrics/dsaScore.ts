import { LeetCodeSubmission, MetricCoverage } from "../../types";
import { safeDay } from "../../utils/dates";
import {calendarDays, weekly} from "./weekly"
const { dsa } = require("./config");


function dsaScore(submissions : LeetCodeSubmission[] | null, range : MetricCoverage){
  const missing = !Array.isArray(submissions);

  const coverage = {
    ...range,
    complete : false, 
    reason : missing ? "Leetcode Submission not found" : "Recent Submission fetched",
  }

  const days = calendarDays(coverage);
  const first = new Map();

  for(const submission of submissions ?? []){
    const date = safeDay(submission.timestamp);

    if(!date) continue;
    const day = days.get(date);

    if(day) day.activeDay = true;

    if(submission.statusDisplay !== "Accepted" || !submission.titleSlug) continue

    const previous = first.get(submission.titleSlug);

    if(!previous || Number(previous.timestamp) > Number(submission.timestamp)){
      first.set(submission.titleSlug, submission);
    }
  }

  let unknownDifficulties = 0;


  for(const solves of first.values()){
    const date = safeDay(solves.timestamp);

    if(!date) continue;

    const day = days.get(date);

    if(!day) continue;

    const level = String(solves.difficulty ?? "").toLowerCase();

    const known = ["easy", "medium", "hard"].includes(level);

    if(!known) unknownDifficulties++;
    
    const points = known ? dsa[level] : dsa.unknown;

    day.points = (day.points ?? 0) + points;
    day.solved = (day.solved ?? 0) + 1;
  }

  const daily = [...days.values()];

  for(const day of daily){
    if(day.activeDay){
      day.points ??= 0;
      day.solved ??= 0;
    }
  }

  return {
    daily,
    weekly: weekly(daily, coverage),
    coverage,
    unknownDifficulties,
    unknownDifficulty: missing ? null : unknownDifficulties,
  }
}

module.exports = {dsaScore};
