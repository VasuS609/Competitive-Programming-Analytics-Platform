import { CodeforcesSubmission } from "../../types";
import { safeDate } from "../../utils/dates";



export function problemKey({problem, contestId} : CodeforcesSubmission) {
  if(!problem?.index) return null;
  if(!problem?.contestId) return null;

  const contest = problem.contestId ?? contestId;

  if(contest !== null) return `${problem.contestId}:${problem.index}`;

  return problem.problemsetName ? `set:${problem.problemsetName}:${problem.index}` : null;

}

export function problemUrl({problem, contestId} : CodeforcesSubmission) {
  const contest = problem?.contestId?? contestId;

  if(contest === null || contest === undefined || !problem?.index) return null;
  
  const category = contest >= 10000 ? "gym" : "contest";

  return `https://codeforces.com/${category}/${contest}/problem/${problem.index}`;
}


//nothing more than finding min timestamp of ok in hash map

export function firstSolves(submissions : CodeforcesSubmission[]){
  const first = new Map<string, CodeforcesSubmission>();

  for(const submission of submissions){
    if(submission.verdict === "OK"){

      const key = problemKey(submission);

      if(!key) continue;

      const previous = first.get(key);

      if(!previous || (submission.creationTimeSeconds ?? Infinity) <  (previous.creationTimeSeconds ?? Infinity)){
        first.set(key, submission);
      }
    }
  }
  return first;
}

export function toSubmission(submission : CodeforcesSubmission){
  const problem = submission.problem || {};

  return {
    id : submission.id,

    date: safeDate(submission.creationTimeSeconds),
    day : safeDate(submission.creationTimeSeconds),

    contestId : problem.contestId ?? submission.contestId ?? null,
    index : problem.index ?? "Unknow Problem",
    questionName : problem.name ?? null,
    tags : problem.tags ?? [],
    verdict : submission.verdict,
    programmingLanguage : submission.programmingLanguage || null,
    problemUrl : problemUrl(problem)
  }

}