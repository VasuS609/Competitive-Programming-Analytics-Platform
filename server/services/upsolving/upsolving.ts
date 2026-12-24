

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
