import { cfAttendedContest } from "../codeforces/cfAttendedContest";
import { fetchCFContestList, fetchContestProblems} from "../codeforces/cfContestList";
import { getFirstSolves, problemKey } from "../codeforces/cfProblem";
import { fetchSubmissions } from "../codeforces/cfTotalAccepted";

import type { UpsolvedProblem, UpsolvingProblem, UpsolvingResult} from "./upsolving";

export async function codeforces(handle: string) : Promise<UpsolvingResult> {

  const submissions = await fetchSubmissions(handle);
  const accepted = getFirstSolves(submissions); //accepted problems thorughout first solves

  const attendedContest = cfAttendedContest(submissions); //attended contests through submissions
  
  const contestList = await fetchCFContestList(); //fetch all contests from codeforces
  const attendedIds = new Set(attendedContest); //convert attended contests to set for faster lookup

  const contests = contestList.filter((contest) => {   //filtering only attended contests
    return attendedIds.has(contest.id);
  })

  const queue : UpsolvingProblem[] = [];
  const upsolved : UpsolvedProblem[] = [];
  const failedContests : number[] = [];
  
  const batchSize = 3;

  for(let i = 0; i < contests.length; i+=batchSize){
    const batch = contests.slice(i, i + batchSize);

    const result = await Promise.allSettled(
      batch.map(async (contest) => {
        const problems = await fetchContestProblems(contest.id);

        return {contest, problems}
      })
    )

    for(const [index, item] of result.entries()){

      if(item.status === "rejected"){
        failedContests.push(batch[index].id);
        continue;
      }

      const {contest, problems} = item.value;
           
      const nextProblem = problems.find( problem => {
        const key = problemKey({
          contestId : contest.id,
          problem : {index : problem.index}
        })

        return key != null && !accepted.has(key); //truly unsolved problem
        });


        if(nextProblem != null){

          queue.push({
            id : `${contest.id}-${nextProblem.index}`,
            name : nextProblem.name,
            index : nextProblem.index,
            contestId : contest.id,
            contestName : contest.name,
            url : `https://codeforces.com/contest/${contest.id}/problem/${nextProblem.index}`,
            difficulty : nextProblem.rating ?? null
          })
          
        }

        if(typeof contest.startTimeSeconds !== "number" || typeof contest.durationSeconds !== "number") continue;

          //now moving to upsolving -- stattimesecdond + duration == contest end time
        const endTime = contest.startTimeSeconds + contest.durationSeconds;

        for(const problem of problems){
          
          const key = problemKey ({
            contestId : contest.id,
            problem : {index : problem.index}
          })

          if(!key) continue;

          const submission = accepted.get(key);

          const solvedAt : number | undefined = submission?.creationTimeSeconds;

          if(solvedAt != null && solvedAt > endTime){
            upsolved.push({
            id : `${contest.id}-${problem.index}`,
            name : problem.name,
            index : problem.index,
            contestId : contest.id,
            contestName : contest.name,
            url : `https://codeforces.com/contest/${contest.id}/problem/${problem.index}`,
            difficulty : problem.rating ?? null,
            solvedAt : solvedAt
          })
          }

      }
    }

  }

    upsolved.sort((a, b) => b.solvedAt - a.solvedAt);

    return {
        queue, 
        upsolved,
        failedContests,
        isPartial : failedContests.length > 0
    };
  }

export function invalidateUpsolving(_platform: string, _handle: string): void {}
