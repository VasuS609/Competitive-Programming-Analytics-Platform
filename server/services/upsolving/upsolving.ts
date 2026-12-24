import { createTtlCache } from "../../utils/ttlCache";


export type UpsolvingProblem = {
    id: string;
    name: string;
    index: string;
    contestId: number;
    contestName: string;
    url: string;
    difficulty: number | null;
};

export type UpsolvedProblem = UpsolvingProblem & {
  solvedAt : number;
}

export type UpsolvingResult = {
    upsolved : UpsolvedProblem[],
    queue : UpsolvingProblem[],
    failedContests : number[],
    isPartial : boolean
}


const upsolvingCache = createTtlCache<UpsolvingResult>({
  ttlMs : 5 * 60 * 1000,
  maxEntries : 5,
  shouldCache : (data) => !data.isPartial
})