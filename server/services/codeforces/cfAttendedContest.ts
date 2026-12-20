import type { CodeforcesSubmission } from "../../types";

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