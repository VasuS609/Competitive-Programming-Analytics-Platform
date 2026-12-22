import type { CodeforcesSubmission } from "../../types";
import { safeDate, safeDay } from "../../utils/dates";

export function problemKey({ problem, contestId }: CodeforcesSubmission) {
  if (!problem?.index) return null;

  const contest = problem.contestId ?? contestId;
  if (contest != null) return `${contest}-${problem.index}`;

  return problem.problemsetName ? `set:${problem.problemsetName}:${problem.index}` : null;
}

export function problemUrl({ problem, contestId }: CodeforcesSubmission) {
  const contest = problem?.contestId ?? contestId;
  if (contest == null || !problem?.index) return null;
  const category = contest >= 100000 ? "gym" : "contest";
  return `https://codeforces.com/${category}/${contest}/problem/${problem.index}`;
}

export function getFirstSolves(submissions: CodeforcesSubmission[]){
  const first = new Map<string, CodeforcesSubmission>();

  for (const submission of submissions) {
    if (submission.verdict !== "OK") continue;

    const key = problemKey(submission);
    if (!key) continue;

    const previous = first.get(key);
    const time = submission.creationTimeSeconds ?? Infinity;

    if (!previous || time < (previous.creationTimeSeconds ?? Infinity)) {
      first.set(key, submission);
    }
  }

  return first;
}

export function solvedProblem([id, submission]: [string, CodeforcesSubmission]) {
  const { problem } = submission;

  return {
    id,
    name: problem?.name || id,
    index: problem?.index,
    solvedAt: safeDate(submission.creationTimeSeconds),
    rating: problem?.rating ?? null,
    tags: problem?.tags ?? [],
    url: problemUrl(submission),
  };
  
}

export function toSubmission(submission: CodeforcesSubmission) {
  const problem = submission.problem || {};
  return {
    id: submission.id,

    date: safeDay(submission.creationTimeSeconds),
    time: safeDate(submission.creationTimeSeconds),

    contestId: problem.contestId ?? submission.contestId ?? null,
    index: problem.index ?? null,
    questionName: problem.name || "Unknown problem",
    rating: problem.rating ?? null,
    tags: problem.tags || [],
    verdict: submission.verdict,
    programmingLanguage: submission.programmingLanguage || null,
    problemUrl: problemUrl(submission),
  };
}
