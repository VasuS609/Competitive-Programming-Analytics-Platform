import { cfAttendedContest } from "../codeforces/cfAttendedContest";
import { fetchContestDetails } from "../codeforces/cfContestList";
import { getFirstSolves, problemKey } from "../codeforces/cfProblem";
import { fetchSubmissions } from "../codeforces/cfTotalAccepted";
import { safeDay } from "../../utils/dates";

import type { UpsolvingProblem, UpsolvingResult } from "./index.ts";

export async function codeforces(handle: string, requestedContest = ""): Promise<UpsolvingResult> {
  const submissions = await fetchSubmissions(handle);
  const attendedIds = cfAttendedContest(submissions);
  const results = await Promise.allSettled(attendedIds.map(fetchContestDetails));
  const contests: UpsolvingResult["contests"] = [];
  const detailsById = new Map<number, Awaited<ReturnType<typeof fetchContestDetails>>>();
  const failed: number[] = [];

  for (const [index, result] of results.entries()) {
    if (result.status === "rejected") {
      failed.push(attendedIds[index]);
      continue;
    }

    const { contest } = result.value;
    detailsById.set(contest.id, result.value);
    contests.push({
      id: String(contest.id),
      name: contest.name,
      date: safeDay(contest.startTimeSeconds),
    });
  }

  const selected = contests.some((contest) => contest.id === requestedContest)
    ? requestedContest
    : contests[0]?.id;

  const selectedId = Number(selected);
  const details = detailsById.get(selectedId);
  
  if (!selected || !details) {
    return {
      contests,
      selected,
      problems: [],
      note: failed.length ? "Some attended contest details are unavailable." : undefined,
      isPartial: failed.length > 0,
    };
  }

  const accepted = getFirstSolves(submissions);
  const contestProblems = details.problems.map((problem) => {
    const key = problemKey({ contestId: selectedId, problem: { index: problem.index } });
    const solved = key !== null && accepted.has(key);
    const attempted =
      key !== null &&
      submissions.some((submission) => problemKey(submission) === key);
    const item: UpsolvingProblem & { solved: boolean } = {
      name: `${problem.index}. ${problem.name}`,
      url: `https://codeforces.com/contest/${selectedId}/problem/${problem.index}`,
      attempted,
      solved,
    };
    return item;
  });
  const solved = contestProblems.filter((problem) => problem.solved).length;
  const problems = contestProblems
    .filter((problem) => !problem.solved)
    .slice(0, 3)
    .map(({ solved: _solved, ...problem }) => problem);

  return {
    contests,
    selected,
    problems,
    solved,
    total: contestProblems.length,
    note: failed.length ? "Some attended contest details are unavailable." : undefined,
    isPartial: failed.length > 0,
  };
}
