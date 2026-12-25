import { errorDetails } from "../../types";
import { fetchContestInfo, getLCStats } from "../leetcode/lcService";
import { contestQuestions } from "../leetcode/lcContestQuestions";
import { safeDay } from "../../utils/dates";

import type { ContestHistory } from "../../types";
import type { UpsolvingProblem, UpsolvingResult } from "./index";

function contestSlug(contest: ContestHistory): string | undefined {
  const title = contest.contest?.title?.trim();
  return title ? title.toLowerCase().replace(/\s+/g, "-") : undefined;
}

function getContestScore(contest: ContestHistory): UpsolvingResult["contestScore"] {
  const solved = contest.problemsSolved;
  const total = contest.totalProblems;
  if (
    typeof solved !== "number" ||
    typeof total !== "number" ||
    !Number.isFinite(solved) ||
    !Number.isFinite(total)
  ) {
    return undefined;
  }
  return { solved, total };
}

export async function leetcode(handle: string, requestedContest = ""): Promise<UpsolvingResult> {
  const [contestInfo, statsResult] = await Promise.all([
    fetchContestInfo(handle),
    getLCStats(handle).then(
      (stats) => ({ stats }),
      (error: unknown) => ({ error }),
    ),
  ]);
  
  const history = contestInfo?.userContestRankingHistory;
  if (!Array.isArray(history)) {
    throw Object.assign(new Error("LeetCode contest history is unavailable"), { status: 502 });
  }

  const contests = history
    .filter((contest) => contest?.attended)
    .map((row) => {
      const id = contestSlug(row);
      if (!id) return undefined;
      return {
        row,
        option: {
          id,
          name: row.contest?.title ?? id,
          date: safeDay(row.contest?.startTime),
        },
      };
    })
    .filter((contest): contest is NonNullable<typeof contest> => Boolean(contest));

  const newestFirst = [...contests].sort((a, b) =>
    (b.option.date ?? "").localeCompare(a.option.date ?? ""),
  );
  const selectedContest =
    newestFirst.find(({ option }) => option.id === requestedContest) ??
    newestFirst[newestFirst.length - 1];
  if (!selectedContest) {
    return { contests: [], problems: [], note: "No attended LeetCode contests found." };
  }

  const { row, option } = selectedContest;
  const score = getContestScore(row);
  const options = newestFirst.map(({ option: contest }) => contest);
  const stats = "stats" in statsResult ? statsResult.stats : undefined;
  const submissions = stats?.recentSubmissions ?? [];
  const attemptedSlugs = new Set<string>();
  const acceptedAt = new Map<string, number>();

  for (const submission of submissions) {
    if (!submission.titleSlug) continue;
    attemptedSlugs.add(submission.titleSlug);
    if (submission.statusDisplay !== "Accepted") continue;

    const timestamp = Number(submission.timestamp);
    if (!Number.isFinite(timestamp) || timestamp <= 0) continue;
    acceptedAt.set(
      submission.titleSlug,
      Math.min(acceptedAt.get(submission.titleSlug) ?? Infinity, timestamp),
    );
  }

  const rank =
    typeof row.ranking === "number" && Number.isFinite(row.ranking) && row.ranking > 0
      ? row.ranking
      : 0;
  let problems: UpsolvingProblem[] = [];
  let solved: number | undefined;
  let total: number | undefined;
  let note: string | undefined;
  let unverified = false;
  let detailsUnavailable = false;

  try {
    const details = await contestQuestions(option.id, handle, rank);
    if (!details?.questions.length) {
      detailsUnavailable = true;
      note = "Contest problem details are unavailable.";
    } else {
      total = details.questions.length;
      const solvedSlugs = new Set(
        details.questions
          .filter((question) => question.accepted === true || acceptedAt.has(question.titleSlug))
          .map((question) => question.titleSlug),
      );
      const hasVerifiedStandings = details.questions.every(
        (question) => typeof question.accepted === "boolean",
      );

      if (hasVerifiedStandings || submissions.length > 0) {
        solved = solvedSlugs.size;
      } else if (score && score.solved >= score.total) {
        solved = score.total;
      }

      let candidates = details.questions.filter((question) => !solvedSlugs.has(question.titleSlug));
      if (!hasVerifiedStandings && submissions.length === 0 && score) {
        candidates = details.questions.slice(Math.max(0, score.solved));
        unverified = score.solved < score.total;
      } else {
        unverified = !hasVerifiedStandings;
      }

      problems = candidates.slice(0, 3).map((question) => {
        const index = details.questions.indexOf(question) + 1;
        return {
          name: `Q${index}. ${question.title}`,
          url: `https://leetcode.com/contest/${option.id}/problems/${question.titleSlug}/`,
          attempted: attemptedSlugs.has(question.titleSlug),
        };
      });
    }
  } catch (error) {
    detailsUnavailable = true;
    note = `Contest problem details are unavailable: ${errorDetails(error).message}`;
  }

  if ("error" in statsResult) {
    const message = errorDetails(statsResult.error).message;
    note = note
      ? `${note} Submission history is unavailable.`
      : `Submission history is unavailable: ${message}`;
  }
  if (detailsUnavailable && score && score.solved >= score.total) {
    solved = score.total;
  }

  return {
    contests: options,
    selected: option.id,
    problems,
    solved,
    total,
    note,
    unverified,
    contestScore: score,
    isPartial: detailsUnavailable || "error" in statsResult || submissions.length >= 50,
  };
}
