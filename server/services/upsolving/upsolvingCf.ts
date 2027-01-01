import { cfAttendedContest } from "../codeforces/cfAttendedContest";
import { fetchContestDetails } from "../codeforces/cfContestList";
import { fetchRatingHistory } from "../codeforces/cfRating";
import { fetchSubmissions } from "../codeforces/cfTotalAccepted";
import { safeDay } from "../../utils/dates";

import type { CodeforcesSubmission } from "../../types";
import type { UpsolvingProblem, UpsolvingResult } from "./index";
import { MAX_RATING_ABOVE_USER } from "./config";
const { classifyVerdict } = require("../../utils/helpers");

type Attempt = {
  solved: boolean;
  wrongAttempts: number;
  latest: CodeforcesSubmission;
};

function contestAttempts(submissions: CodeforcesSubmission[], contestId: number) {
  const attempts = new Map<string, Attempt>();
  for (const submission of submissions) {
    const { problem, verdict } = submission;
    if (!problem?.index || (problem.contestId ?? submission.contestId) !== contestId) continue;

    const attempt = attempts.get(problem.index) ?? {
      solved: false, wrongAttempts: 0, latest: submission,
    };
    if (verdict === "OK") attempt.solved = true;
    if (verdict && classifyVerdict(verdict) === "notAccepted") attempt.wrongAttempts++;

    const time = submission.creationTimeSeconds ?? 0;
    const previousTime = attempt.latest.creationTimeSeconds ?? 0;
    if (time > previousTime ||
        (time === previousTime && (submission.id ?? 0) > (attempt.latest.id ?? 0))) {
      attempt.latest = submission;
    }
    attempts.set(problem.index, attempt);
  }
  return attempts;
}

export async function codeforces(handle: string, requestedContest = ""): Promise<UpsolvingResult> {
  const submissions = await fetchSubmissions(handle);
  const attendedIds = cfAttendedContest(submissions);
  const [results, history] = await Promise.all([
    Promise.allSettled(attendedIds.map(fetchContestDetails)),
    fetchRatingHistory(handle).catch(() => null),
  ]);
  const currentRating = history?.at(-1)?.newRating ?? null;
  const contests: UpsolvingResult["contests"] = [];
  const detailsById = new Map<number, Awaited<ReturnType<typeof fetchContestDetails>>>();
  const failed: number[] = [];

  for (const [index, result] of results.entries()) {
    if (result.status === "rejected") {
      failed.push(attendedIds[index]);
      continue;
    }

    const { contest } = result.value;
    const id = contest.id ?? attendedIds[index];
    detailsById.set(id, result.value);
    contests.push({
      id: String(id),
      name: contest.name,
      date: safeDay(contest.startTimeSeconds),
    });
  }

  const selected = contests.some((contest) => contest.id === requestedContest)
    ? requestedContest
    : contests[0]?.id;

  const selectedId = Number(selected);
  const details = detailsById.get(selectedId);
  
  const notes = [];
  if (failed.length) notes.push("Some attended contest details are unavailable.");
  if (!history) notes.push("Codeforces rating history is unavailable.");
  const result = {
    contests, selected, currentRating,
    note: notes.join(" ") || undefined,
    isPartial: notes.length > 0,
  };
  if (!selected || !details) return { ...result, problems: [], recommendedProblem: null };

  const attempts = contestAttempts(submissions, selectedId);
  const problems: UpsolvingProblem[] = [];
  let recommendedProblem: UpsolvingProblem | null = null;
  let bestRating = Infinity;
  for (const problem of details.problems) {
    const attempt = attempts.get(problem.index);
    if (attempt?.solved) continue;
    const submitted = attempt?.latest.problem;
    const rating = problem.rating ?? submitted?.rating ?? null;
    const item = {
      name: `${problem.index}. ${problem.name}`,
      url: `https://codeforces.com/contest/${selectedId}/problem/${problem.index}`,
      attempted: !!attempt,
      rating,
      tags: problem.tags ?? submitted?.tags ?? [],
      wrongAttempts: attempt?.wrongAttempts ?? 0,
      lastVerdict: attempt?.latest.verdict ?? null,
    };
    problems.push(item);
    if (currentRating !== null && rating !== null &&
        rating <= currentRating + MAX_RATING_ABOVE_USER && rating < bestRating) {
      bestRating = rating;
      recommendedProblem = item;
    }
  }

  return {
    ...result,
    problems,
    recommendedProblem,
    solved: details.problems.length - problems.length,
    total: details.problems.length,
  };
}
