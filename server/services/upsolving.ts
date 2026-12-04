import { fetchJson } from "../utils/httpClient";
import type { CodeforcesSubmission } from "../types";
import { createTtlCache } from "../utils/ttlCache";
const { fetchSubmissions } = require("./codeforces/cfTotalAccepted");
const { fetchContestInfo, getLCStats } = require("./leetcode/lcService");

type Candidate = { name: string; url: string; attempted: boolean; solved: boolean };
type Contest = { id: string; name: string };
type Result = {
  contests: Contest[];
  selected?: string;
  problems: Candidate[];
  solved?: number;
  total?: number;
  note?: string;
};
const cache = createTtlCache<Result>({
  shouldCache: (result) => result.total != null || !result.contests.length,
});

export function queue(problems: Candidate[]) {
  const missedProblems = problems.filter((problem) => problem.attempted && !problem.solved);
  const lastAttempt = problems.reduce(
    (last, problem, index) => (problem.attempted ? index : last),
    -1,
  );
  // After the last attempt, continue from the beginning if needed.
  const next = [...problems.slice(lastAttempt + 1), ...problems.slice(0, lastAttempt + 1)];
  const nextProblems = next.filter((problem) => !problem.solved && !problem.attempted).slice(0, 2);
  return [...missedProblems, ...nextProblems];
}

async function codeforces(handle: string, selected: string): Promise<Result> {
  const submissions: CodeforcesSubmission[] = await fetchSubmissions(handle);
  const attendedIds = new Set<number>();
  for (const submission of submissions) {
    if (submission.author?.participantType === "CONTESTANT" && submission.contestId) {
      attendedIds.add(submission.contestId);
    }
  }

  const contests = [...attendedIds]
    .sort((a, b) => b - a)
    .map((id) => ({ id: String(id), name: "Contest " + id }));
  const contest = contests.find((row) => row.id === selected) ?? contests[0];
  if (!contest) return { contests, problems: [] };
  const standings = await fetchJson<{
    status: string;
    result: {
      contest: { name: string; phase: string };
      problems: { index: string; name: string }[];
    };
  }>("https://codeforces.com/api/contest.standings?from=1&count=1&contestId=" + contest.id);
  if (standings.status !== "OK") throw new Error("Contest standings unavailable");
  contest.name = standings.result.contest.name;
  if (standings.result.contest.phase !== "FINISHED")
    return {
      contests,
      selected: contest.id,
      problems: [],
      note: "This contest is still in progress.",
    };
  const entries = submissions.filter((s) => String(s.problem?.contestId) === contest.id);
  const problems = standings.result.problems.map(({ index, name }) => {
    const attempts = entries.filter((s) => s.problem?.index === index);
    return {
      name: index + ". " + name,
      url: "https://codeforces.com/contest/" + contest.id + "/problem/" + index,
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

type LCHistory = {
  attended: boolean;
  ranking: number;
  contest: { title: string; startTime: number };
};
type Standing = {
  total_rank: { username: string }[];
  submissions: Record<string, unknown>[];
  questions: { question_id: number; title: string; title_slug: string }[];
};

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
  }));
  const index = Math.max(
    0,
    contests.findIndex((c) => c.id === selected),
  );
  const contest = contests[index];
  if (!contest) return { contests, problems: [] };
  const entry = history[index];
  const rankingsPerPage = 25;
  const page = Math.max(1, Math.ceil(entry.ranking / rankingsPerPage));
  let ranking: Standing;
  try {
    ranking = await fetchJson<Standing>(
      "https://leetcode.com/contest/api/ranking/" +
        contest.id +
        "/?pagination=" +
        page +
        "&region=global",
    );
  } catch {
    return {
      contests,
      selected: contest.id,
      problems: [],
      note: "LeetCode standings could not be loaded for this contest.",
    };
  }
  const position = ranking.total_rank.findIndex(
    (user) => user.username.toLowerCase() === handle.toLowerCase(),
  );
  const results = ranking.submissions[position];
  if (!results || !Array.isArray(ranking.questions))
    return {
      contests,
      selected: contest.id,
      problems: [],
      note: "Question-level standings unavailable for this account.",
    };
  const stats: {
    problems: { id: string }[];
    recentSubmissions: { titleSlug: string; timestamp: number | string }[];
  } = await getLCStats(handle);
  const knownSolved = new Set(stats.problems.map((p) => p.id));
  const contestEnd = entry.contest.startTime + 90 * 60;
  const problems = ranking.questions.map((question) => ({
    name: question.title,
    url: "https://leetcode.com/problems/" + question.title_slug + "/",
    solved: !!results[question.question_id] || knownSolved.has(question.title_slug),
    attempted: stats.recentSubmissions.some((submission) => {
      const time = Number(submission.timestamp);
      return (
        submission.titleSlug === question.title_slug &&
        time >= entry.contest.startTime &&
        time < contestEnd
      );
    }),
  }));
  return {
    contests,
    selected: contest.id,
    solved: problems.filter((p) => p.solved).length,
    total: problems.length,
    problems: queue(problems),
    note: "LeetCode exposes limited recent attempts. Older practice solves and failed attempts may be missing.",
  };
}

export function getUpsolving(platform: string, handle: string, contest: string) {
  return cache.get(JSON.stringify([platform, handle.toLowerCase(), contest]), () =>
    platform === "codeforces" ? codeforces(handle, contest) : leetcode(handle, contest),
  );
}
