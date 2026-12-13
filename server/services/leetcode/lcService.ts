import type { RefreshOptions } from "../../utils/ttlCache";
import { createTtlCache } from "../../utils/ttlCache";
import { withLCClient } from "./lcClient";
import { fetchRecentAccepted, type RecentSubmission } from "./lcRecent";
import { solvedCounts } from "./lcCounts";
import { errorDetails, isRecord } from "../../types";
const { getSolvedProblems, syncSolvedProblems } = require("../solvedProblemService");
const { safeDay } = require("../../utils/dates");

const { leetcodeJourney } = require("../journey");

type ContestHistory = { attended: boolean; rating: number; contest?: { startTime?: number } };
type ContestInfo = {
  userContestRanking?: { rating?: number | string; globalRanking?: number };
  userContestRankingHistory?: ContestHistory[];
};
type MatchedUser = {
  submitStats?: { acSubmissionNum?: Array<{ difficulty: string; count: number }> };
  submissionCalendar?: unknown;
  profile?: { ranking?: number };
};
type LeetCodeStats = {
  handle: string;
  totalSolved: number | null;
  problemSolved: number | null;
  easySolved: number | null;
  mediumSolved: number | null;
  hardSolved: number | null;
  rank: number | null;
  globalRank: number | null;
  contestGlobalRank: number | null;
  rating: number | null;
  currentRating: number | null;
  ratingHistory: Array<{ date: string; rating: number }>;
  journey: unknown[];
  submissionCalendar: Record<string, unknown> | null;
  availability: { solved: boolean; contest: boolean; calendar: boolean };
  problems: Array<{ id: string; difficulty: string | null; [key: string]: unknown }>;
  recentSubmissions: RecentSubmission[];
  recentSubmissionsAvailable: boolean;
  recentSubmissionList: RecentSubmission[];
  fetchedAt: string;
};

const { handleKey } = require("../../utils/helpers");
const statsCache = createTtlCache<LeetCodeStats>({
  shouldCache: (stats: LeetCodeStats) => Object.values(stats.availability).every(Boolean),
});

function normalizeRatingHistory(history: unknown): Array<{ date: string; rating: number }> {
  if (!Array.isArray(history)) return [];

  return (history as ContestHistory[])
    .filter(
      (contest) => contest.attended && contest.rating != null && contest.contest?.startTime != null,
    )
    .map((contest) => ({
      date: contest.contest?.startTime == null ? null : safeDay(contest.contest.startTime),
      rating: Number(contest.rating),
    }))
    .filter((contest) => contest.date !== null && Number.isFinite(contest.rating))
    .sort((a, b) => a.date.localeCompare(b.date));
}

async function fetchContestInfo(handle: string): Promise<ContestInfo | undefined> {
  try {
    const response = await withLCClient((client) => client.user_contest_info(handle));
    return isRecord(response) ? (response as ContestInfo) : undefined;
  } catch (error) {
    console.warn("leetcode contest info unavailable for", handle, "-", errorDetails(error).message);
    return undefined;
  }
}

async function getCompleteUserData(handle: string): Promise<LeetCodeStats> {
  const [user, contestInfo] = await Promise.all([
    withLCClient((client) => client.user(handle)),
    fetchContestInfo(handle),
  ]);

  if (!isRecord(user) || !isRecord(user.matchedUser)) {
    throw Object.assign(new Error(`LeetCode user "${handle}" not found`), { status: 404 });
  }

  const matchedUser = user.matchedUser as MatchedUser;
  const recentSubmissionList = Array.isArray(user.recentSubmissionList)
    ? (user.recentSubmissionList as RecentSubmission[])
    : null;
  const contestRanking = contestInfo?.userContestRanking;
  const ratingValue = contestRanking?.rating;
  const ratingNumber = ratingValue == null || ratingValue === "" ? null : Number(ratingValue);
  const rating = Number.isFinite(ratingNumber) ? ratingNumber : null;

  const ratingHistory = normalizeRatingHistory(contestInfo?.userContestRankingHistory);
  const recent = await fetchRecentAccepted(handle, recentSubmissionList);
  const global = solvedCounts(recent.globalStats);
  const counts = global.totalSolved === null ? solvedCounts(matchedUser.submitStats) : global;
  syncSolvedProblems("leetcode", handle, recent.problems);
  const problems: Array<{ id: string; difficulty: string | null }> = getSolvedProblems(
    "leetcode",
    handle,
  );
  const difficulties = new Map<string, string | null>(
    problems.map(({ id, difficulty }) => [id, difficulty]),
  );
  const recentSubmissions = recent.submissions;
  let calendarValue = matchedUser.submissionCalendar;
  if (typeof calendarValue === "string") {
    try {
      calendarValue = JSON.parse(calendarValue);
    } catch (error) {
      console.warn(
        "leetcode submission calendar is invalid for",
        handle,
        "-",
        errorDetails(error).message,
      );
      calendarValue = null;
    }
  }
  const submissionCalendar = isRecord(calendarValue) ? calendarValue : null;

  return {
    handle,
    ...counts,
    problemSolved: counts.totalSolved,
    rank: matchedUser.profile?.ranking || null,
    globalRank: matchedUser.profile?.ranking || null,
    contestGlobalRank: contestRanking?.globalRanking || null,
    rating,
    currentRating: rating,
    ratingHistory,
    journey: leetcodeJourney(recentSubmissionList, submissionCalendar, ratingHistory),
    submissionCalendar,
    availability: {
      solved: counts.totalSolved !== null,
      contest: contestInfo !== undefined,
      calendar: submissionCalendar !== null,
    },
    problems,
    recentSubmissions: recentSubmissions.map((submission) => ({
      ...submission,
      difficulty: submission.difficulty ?? difficulties.get(submission.titleSlug),
    })),
    recentSubmissionsAvailable: recentSubmissionList !== null || recentSubmissions.length > 0,
    recentSubmissionList: recentSubmissionList || [],
    fetchedAt: new Date().toISOString(),
  };
}

function getLCStats(handle: string, options?: RefreshOptions): Promise<LeetCodeStats> {
  return statsCache.get(
    handleKey(handle),
    () => getCompleteUserData(String(handle).trim()),
    options,
  );
}

async function getLCRatingHistory(handle: string) {
  const stats = await getLCStats(handle);
  if (!stats.availability.contest) {
    throw Object.assign(new Error("LeetCode contest history is unavailable"), { status: 502 });
  }
  return stats.ratingHistory;
}

module.exports = { getLCStats, getLCRatingHistory, fetchContestInfo };
