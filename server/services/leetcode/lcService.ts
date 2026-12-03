import type { RefreshOptions } from "../../utils/ttlCache";
import { createTtlCache } from "../../utils/ttlCache";
import type { LeetCodeSubmission } from "../../types";
import { errorDetails, isRecord } from "../../types";
const { Credential, LeetCode, fetcher } = require("leetcode-query");
const { fetchUpstream, DEFAULT_TIMEOUT_MS } = require("../../utils/httpClient");
const { getSolvedProblems, syncSolvedProblems } = require("../solvedProblemService");
const { getLastNDates, safeDay } = require("../../utils/dates");

const { leetcodeJourney } = require("../journey");

type LCClient = {
    user: (handle: string) => Promise<unknown>;
    user_contest_info: (handle: string) => Promise<unknown>;
    graphql: (query: { query: string; variables: Record<string, unknown> }) => Promise<unknown>;
};
type ContestHistory = { attended: boolean; rating: number; contest?: { startTime?: number } };
type ContestInfo = {
    userContestRanking?: { rating?: number | string; globalRanking?: number };
    userContestRankingHistory?: ContestHistory[];
};
type RecentSubmission = LeetCodeSubmission & { titleSlug: string; title: string };
type MatchedUser = {
    submitStats?: { acSubmissionNum?: Array<{ difficulty: string; count: number }> };
    submissionCalendar?: unknown;
    profile?: { ranking?: number };
};
type LeetCodeStats = {
    handle: string;
    totalSolved: number;
    problemSolved: number;
    easySolved: number;
    mediumSolved: number;
    hardSolved: number;
    rank: number | null;
    globalRank: number | null;
    contestGlobalRank: number | null;
    rating: number | null;
    currentRating: number | null;
    ratingHistory: Array<{ date: string; rating: number }>;
    journey: unknown[];
    submissionCalendar: Record<string, unknown> | null;
    availability: { contest: boolean; calendar: boolean };
    problems: Array<{ id: string; difficulty: string | null; [key: string]: unknown }>;
    recentSubmissions: RecentSubmission[];
    recentSubmissionsAvailable: boolean;
    recentSubmissionList: RecentSubmission[];
    fetchedAt: string;
};

let clientPromise: Promise<LCClient> | undefined;
function getLCClient(): Promise<LCClient> {
    if (!clientPromise) {
        fetcher.set(async (url: string, options: RequestInit) => {
            const response = await fetchUpstream(url, { ...options, signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS) }, { retry: true });
            if (response.status === 403 && options?.method === "POST") {
                await response.body?.cancel();
                throw Object.assign(new Error("LeetCode rejected its session"), { code: "LEETCODE_SESSION", status: 502 });
            }
            return response;
        });
        const credential = new Credential();
        clientPromise = credential.init().then(() => new LeetCode(credential) as LCClient).catch((error: unknown) => {
            clientPromise = undefined;
            throw error;
        });
    }
    const pending = clientPromise;
    if (!pending) throw new Error("Unable to initialize the LeetCode client");
    return pending;
} 

async function withLCClient<T>(load: (client: LCClient) => Promise<T>): Promise<T> {
    const pending = getLCClient();
    try {
        return await load(await pending);
    } catch (error) {
        if (errorDetails(error).code !== "LEETCODE_SESSION") throw error;
        if (clientPromise === pending) clientPromise = undefined;
        return load(await getLCClient());
    }
}
const { handleKey } = require("../../utils/helpers");
const statsCache = createTtlCache<LeetCodeStats>({
    shouldCache: (stats: LeetCodeStats) => Object.values(stats.availability).every(Boolean),
});
const problemDifficultyCache = new Map<string, string>();

const RECENT_AC_QUERY = `query recentAcSubmissions($username: String!, $limit: Int!) {

  recentAcSubmissionList(username: $username, limit: $limit) {
    id
    title
    titleSlug
    timestamp
  }
}`;

function normalizeRatingHistory(history: unknown): Array<{ date: string; rating: number }> {
    if (!Array.isArray(history)) return [];

    return (history as ContestHistory[])
        .filter((contest) => contest.attended && contest.rating != null && contest.contest?.startTime != null)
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
        return isRecord(response) ? response as ContestInfo : undefined;
    } catch (error) {
        console.warn("leetcode contest info unavailable for", handle, "-", errorDetails(error).message);
        return undefined;
    }
}

async function fetchProblemDifficulties(slugs: string[]): Promise<Map<string, string | null>> {
    const uncachedSlugs = [...new Set(slugs)].filter(
        (slug) => slug && !problemDifficultyCache.has(slug),
    );

    for (let offset = 0; offset < uncachedSlugs.length; offset += 10) {
        const batch = uncachedSlugs.slice(offset, offset + 10);
        const variables: Record<string, unknown> = {};
        const variableDefinitions = batch.map((slug: string, index: number) => {
            variables[`slug${index}`] = slug;
            return `$slug${index}: String!`;
        });
        const questions = batch.map(
            (_, index) => `problem${index}: question(titleSlug: $slug${index}) { difficulty }`,
        );

        try {
            const response = await withLCClient((client) => client.graphql({
                query: `query problemDifficulties(${variableDefinitions.join(", ")}) { ${questions.join(" ")} }`,
                variables,
            }));

            batch.forEach((slug, index) => {
                const data = isRecord(response) && isRecord(response.data) ? response.data : {};
                const rawProblem = data[`problem${index}`];
                const problem = isRecord(rawProblem) ? rawProblem : {};
                const difficulty = problem.difficulty;
                if (typeof difficulty === "string" && ["Easy", "Medium", "Hard"].includes(difficulty)) {
                    problemDifficultyCache.set(slug, difficulty);
                }
            });
        } catch (error) {
            console.warn("leetcode problem difficulty lookup unavailable:", errorDetails(error).message);
        }
    }

    return new Map(
        slugs.map((slug) => [slug, problemDifficultyCache.get(slug) ?? null]),
    );
}


async function fetchRecentAccepted(handle: string, fallbackSubmissions: RecentSubmission[] | null | undefined) {
    let accepted: RecentSubmission[] = [];

    try {
        const res = await withLCClient((client) => client.graphql({
            query: RECENT_AC_QUERY,
            variables: { username: handle, limit: 50 },
        }));
        const data = isRecord(res) && isRecord(res.data) ? res.data : {};
        accepted = Array.isArray(data.recentAcSubmissionList)
            ? data.recentAcSubmissionList as RecentSubmission[]
            : [];
    } catch (error) {
        console.warn("leetcode recent AC list unavailable for", handle, "-", errorDetails(error).message);
    }

    if (!accepted.length) {
        accepted = (fallbackSubmissions || []).filter((s) => s.statusDisplay === "Accepted");
    }

    const unique = new Map<string, { id: string; name: string; rating: null; url: string }>();
    accepted.forEach((submission: RecentSubmission) => {
        if (!unique.has(submission.titleSlug)) {
            unique.set(submission.titleSlug, {
                id: submission.titleSlug,
                name: submission.title,
                rating: null,
                url: `https://leetcode.com/problems/${submission.titleSlug}/`,
            });
        }
    });
    const problems = [...unique.values()];
    const difficulties = await fetchProblemDifficulties(problems.map(({ id }) => id));

    return problems.map((problem) => ({
        ...problem,
        difficulty: difficulties.get(problem.id),
    }));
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
        ? user.recentSubmissionList as RecentSubmission[]
        : null;
    const contestRanking = contestInfo?.userContestRanking;
    const ratingValue = contestRanking?.rating;
    const ratingNumber = ratingValue == null || ratingValue === "" ? null : Number(ratingValue);
    const rating = Number.isFinite(ratingNumber) ? ratingNumber : null;

    const counts = matchedUser.submitStats?.acSubmissionNum || [];
    const find = (level: string) => counts.find((c) => c.difficulty === level)?.count ?? 0;

    const easySolved = find("Easy");
    const mediumSolved = find("Medium");
    const hardSolved = find("Hard");
   
    
    const totalSolved = find("All") || easySolved + mediumSolved + hardSolved;

    const ratingHistory = normalizeRatingHistory(contestInfo?.userContestRankingHistory);
    const recentProblems = await fetchRecentAccepted(handle, recentSubmissionList);
    await syncSolvedProblems("leetcode", handle, recentProblems);
    const problems: Array<{ id: string; difficulty: string | null }> = getSolvedProblems("leetcode", handle);
    const difficulties = new Map<string, string | null>(problems.map(({ id, difficulty }) => [id, difficulty]));
    const recentSubmissions = Array.isArray(recentSubmissionList) ? recentSubmissionList : [];
    const missingSlugs = recentSubmissions
        .filter((submission) => submission.statusDisplay === "Accepted" &&
            !submission.difficulty && !difficulties.get(submission.titleSlug))
        .map((submission) => submission.titleSlug);
    const missingDifficulties = await fetchProblemDifficulties(missingSlugs);
    let calendarValue = matchedUser.submissionCalendar;
    if (typeof calendarValue === "string") {
        try {
            calendarValue = JSON.parse(calendarValue);
        } catch (error) {
            console.warn("leetcode submission calendar is invalid for", handle, "-", errorDetails(error).message);
            calendarValue = null;
        }
    }
    const submissionCalendar = isRecord(calendarValue) ? calendarValue : null;

    return {
        handle,
        totalSolved,
        problemSolved: totalSolved,
        easySolved,
        mediumSolved,
        hardSolved,
        rank: matchedUser.profile?.ranking || null,
        globalRank: matchedUser.profile?.ranking || null,
        contestGlobalRank: contestRanking?.globalRanking || null,
        rating,
        currentRating: rating,
        ratingHistory,
        journey: leetcodeJourney(recentSubmissionList, submissionCalendar, ratingHistory),
        submissionCalendar,
        availability: { contest: contestInfo !== undefined, calendar: submissionCalendar !== null },
        problems,
        recentSubmissions: recentSubmissions.map((submission) => ({
            ...submission,
            difficulty: submission.difficulty ?? difficulties.get(submission.titleSlug) ??
                missingDifficulties.get(submission.titleSlug),
        })),
        recentSubmissionsAvailable: Array.isArray(recentSubmissionList),
        recentSubmissionList: recentSubmissionList || [],
        fetchedAt: new Date().toISOString(),
    };
}

function getLCStats(handle: string, options?: RefreshOptions): Promise<LeetCodeStats> {
  return statsCache.get(handleKey(handle), () => getCompleteUserData(String(handle).trim()), options);
}

async function getLCRatingHistory(handle: string) {
    const stats = await getLCStats(handle);
    if (!stats.availability.contest) {
        throw Object.assign(new Error("LeetCode contest history is unavailable"), { status: 502 });
    }
    return stats.ratingHistory;
}

async function getLCAcceptedActivity(handle: string, days = 7) {
    const stats = await getLCStats(handle);
    const dates = new Set(getLastNDates(days));
    const acceptedByDate = new Map<string, Set<string>>();

    for (const submission of stats.recentSubmissionList || []) {
        const date = safeDay(submission.timestamp);
        if (submission.statusDisplay !== "Accepted" || !date || !dates.has(date)) continue;

        if (!acceptedByDate.has(date)) acceptedByDate.set(date, new Set<string>());
        acceptedByDate.get(date)?.add(submission.titleSlug || submission.title);
    }

    return [...acceptedByDate.entries()].map(([date, problems]) => ({
        date,
        accepted: problems.size,
    }));
}

module.exports = { getLCStats, getLCRatingHistory, getLCAcceptedActivity };
