export type CodeforcesProblem = {
  contestId: number;
  index: string;
  name: string;
  rating?: number;
  tags?: string[];
};
export type CodeforcesSubmission = {
  id?: number;
  verdict?: string;
  creationTimeSeconds: number;
  problem: CodeforcesProblem;
};

export function problemKey(problem: CodeforcesProblem) {
  return `${problem.contestId}-${problem.index}`;
}

export function problemUrl(problem: CodeforcesProblem) {
  const category = problem.contestId >= 100000 ? "gym" : "contest";
  return `https://codeforces.com/${category}/${problem.contestId}/problem/${problem.index}`;
}
