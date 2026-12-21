import * as __esmImport0 from "./codeforces/cfTotalAccepted.js";
import * as __esmImport1 from "./leetcode/lcService.js";
import { safeDay } from "../utils/dates.js";
import { contestQuestions } from "./leetcode/lcContestQuestions.js";
import type { RecentSubmission } from "./leetcode/lcRecent.js";
import { problemUrl } from "./codeforces/cfProblem.js";
import { fetchJson } from "../utils/httpClient.js";
import type { CodeforcesSubmission } from "../types.js";
import { createTtlCache } from "../utils/ttlCache.js";
const { fetchSubmissions } = __esmImport0;
const { fetchContestInfo, getLCStats } = __esmImport1;

type Candidate = { name: string; url: string; attempted: boolean; solved: boolean };
type Contest = { id: string; name: string; date: string | null };

type Result = {
  contests: Contest[];
  selected?: string;
  problems: Candidate[];
  solved?: number;
  total?: number;
  note?: string;
  unverified?: boolean;
  contestScore?: { solved: number; total: number };
};

type Problem = {
  id : string,
  name : string,
  index : string,
  contestName : string,
  url : string;
  difficulty : number | string | null,
  solvedAt ?: number
}

type UpsolvingData = {
  queue: Problem[];
  upsolved: Problem[];
}

type LCHistory = {
  attended: boolean;
  ranking: number;
  problemsSolved: number;
  totalProblems: number;
  contest: { title: string; startTime: number };
};

type CFContest = { id: number; name: string; startTimeSeconds: number };

const cache = createTtlCache<Result>({
  shouldCache: (result) => result.total != null || !result.contests.length,
});


export function queue(problems: Candidate[]) {
  // const missedProblems = problems.filter((problem) => problem.attempted && !problem.solved);
  // const lastAttempt = problems.reduce(
  //   (last, problem, index) => (problem.attempted ? index : last),
  //   -1,
  // );
  // // After the last attempt, continue from the beginning if needed.
  // const next = [...problems.slice(lastAttempt + 1), ...problems.slice(0, lastAttempt + 1)];
  // const nextProblems = next.filter((problem) => !problem.solved && !problem.attempted).slice(0, 2);
  // return [...missedProblems, ...nextProblems];

  const queue = [];
  const upsolved = [];

  for(const contest of attendedCont)
}

const calendar = createTtlCache<Map<string, CFContest>>({ ttlMs: 3600000, maxEntries: 1 });

async function contestCalendar() {
  return calendar.get("contests", async () => {
    const list = await fetchJson<{ result: CFContest[] }>("https://codeforces.com/api/contest.list");
    return new Map(list.result.map(contest => [String(contest.id), contest]));
  });
}

async function codeforces(handle: string, selected: string): Promise<Result> {
  const submissions: CodeforcesSubmission[] = await fetchSubmissions(handle);
  const attendedIds = new Set<number>();
  for (const submission of submissions) {
    const id = submission.problem?.contestId ?? submission.contestId;
    if (submission.author?.participantType === "CONTESTANT" && id != null) {
      attendedIds.add(id);
    }
  }

  const names = attendedIds.size > 1 ? await contestCalendar().catch(() => null) : null;
  
  const contests = [...attendedIds]
    .sort((a, b) => b - a)
    .map(id => {
      const info = names?.get(String(id));
      return { id: String(id), name: info?.name ?? "Contest " + id, date: safeDay(info?.startTimeSeconds) };
    });

  const contest = contests.find((row) => row.id === selected) ?? contests[0];

  if (!contest) return { contests, problems: [] };

  const standings = await fetchJson<{
    status: string;
    result: {
      contest: { name: string; phase: string; startTimeSeconds?: number };
      problems: { index: string; name: string }[];
    };
  }>(`https://codeforces.com/api/contest.standings?contestId=${contest.id}`);

  if (standings.status !== "OK") throw new Error("Contest standings unavailable");

  contest.name = standings.result.contest.name;
  contest.date = safeDay(standings.result.contest.startTimeSeconds) ?? contest.date;

  if (standings.result.contest.phase !== "FINISHED")
    return {
      contests,
      selected: contest.id,
      problems: [],
      note: "This contest is still in progress.",
    };

  const entries = submissions.filter((s) => String(s.problem?.contestId ?? s.contestId) === contest.id);
  
  const problems = standings.result.problems.map(({ index, name }) => {
    const attempts = entries.filter((s) => s.problem?.index === index);

    return {
      name: index + ". " + name,
      url: problemUrl({ contestId: Number(contest.id), problem: { index } })!,
      attempted: attempts.some((s) => s.author?.participantType === "CONTESTANT"),
      solved: attempts.some((s) => s.verdict === "OK"),
    };

  });

  return {
    contests,
    selected: contest.id,
    problems: queue(problems),
    solved: problems.filter((p) => p.solved).length,
    total: problems.length,
  };
}


async function leetcode(handle: string, selected: string): Promise<Result> {
  const info = await fetchContestInfo(handle);

  if (!Array.isArray(info?.userContestRankingHistory))
    throw new Error("LeetCode contest attendance unavailable");

  const history = (info.userContestRankingHistory as LCHistory[])
    .filter((row) => row.attended)
    .sort((a, b) => b.contest.startTime - a.contest.startTime);

  const contests = history.map(({ contest }) => ({
    id: contest.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/-$/, ""),
    name: contest.title,
    date: safeDay(contest.startTime),
  }));

  const index = selected
    ? Math.max(0, contests.findIndex(c => c.id === selected))
    : Math.max(0, history.findIndex(row => row.problemsSolved !== row.totalProblems));
  const contest = contests[index];
  if (!contest) return { contests, problems: [] };
  const entry = history[index];
  const { problemsSolved: solved, totalProblems: total } = entry;
  const contestScore = Number.isInteger(solved) && Number.isInteger(total) &&
    total > 0 && solved >= 0 && solved <= total ? { solved, total } : undefined;
  const base = { contests, selected: contest.id, contestScore };
  if (contestScore && solved === total) return { ...base, solved, total, problems: [] };

  const details = await contestQuestions(contest.id, handle, entry.ranking);
  if (!details || (contestScore && details.questions.length !== total)) {
    return { ...base, problems: [], note: "LeetCode did not return the complete contest question list." };
  }

  const stats: { problems: { id: string }[]; recentSubmissions: RecentSubmission[] } | null =
    await getLCStats(handle).catch(() => null);
  const knownSolved = new Set(stats?.problems.map(p => p.id));
  const { startTime } = entry.contest;
  const attempts = (stats?.recentSubmissions ?? []).filter(submission => {
    const time = Number(submission.timestamp);
    return details.duration && time >= startTime && time < startTime + details.duration;
  });

  let identified = 0;
  const problems = details.questions.map((question, i) => {
    const submissions = attempts.filter(row => row.titleSlug === question.titleSlug);
    const accepted = question.accepted || submissions.some(row => row.statusDisplay === "Accepted");
    if (accepted) identified++;
    return {
      name: "Q" + (i + 1) + ". " + question.title,
      url: "https://leetcode.com/problems/" + question.titleSlug + "/",
      solved: accepted || knownSolved.has(question.titleSlug),
      attempted: accepted || submissions.length > 0,
    };
  });

  const known = problems.filter(p => p.solved).length;
  const unverified = known < problems.length && (contestScore
    ? identified !== solved
    : details.questions.some(q => q.accepted == null));
  if (unverified) {
    // A score gives a difficulty starting point, never proof of which questions were solved.
    const candidates = problems.filter(p => !p.solved);
    const missing = contestScore ? Math.max(0, solved - identified) : 0;
    const offset = Math.min(missing, candidates.length - 1);
    const suggested = candidates.slice(offset, offset + Math.min(2, contestScore ? total - solved : 2));
    return {
      ...base, unverified, problems: suggested,
      note: "LeetCode did not confirm which questions you solved. Some suggestions may already be complete.",
    };
  }

  return {
    ...base,
    solved: known,
    total: problems.length,
    problems: queue(problems),
    note: known < problems.length
      ? "Older practice solves and failed attempts may be missing from LeetCode’s public history."
      : undefined,
  };
}

export function invalidateUpsolving(platform: string, handle: string) {
  const prefix = platform + ":" + handle.toLowerCase() + ":";
  cache.invalidate(key => key.startsWith(prefix));
}

export function getUpsolving(platform: string, handle: string, contest: string) {
  return cache.get([platform, handle.toLowerCase(), contest].join(":"), () =>
    platform === "codeforces" ? codeforces(handle, contest) : leetcode(handle, contest),
  );
}
