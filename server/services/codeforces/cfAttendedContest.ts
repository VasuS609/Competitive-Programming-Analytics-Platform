import type { CodeforcesSubmission } from "../../types";
import { fetchCFContestList } from "./cfContestList";

export function cfAttendedContest(submissions: CodeforcesSubmission[]): number[] {
    const attended = new Set<number>();
    
    for(const submission of submissions){
        if(submission.author?.participantType !== "CONTESTANT"){
            continue;
        }

        if(submission.contestId == null) continue;

        attended.add(submission.contestId);
    }


    return [...attended];
}

export async function fetchCFAttendedContest(submissions : CodeforcesSubmission[]){

    const contests = await fetchCFContestList();
    const attendedIds = new Set(cfAttendedContest(submissions));
    
    return contests.filter((contest) => attendedIds.has(contest.id));
}
