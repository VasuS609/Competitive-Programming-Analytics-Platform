import type { RefreshOptions } from "../../utils/ttlCache";
const { createTtlCache } = require("../../utils/ttlCache");
const { Credential, LeetCode, fetcher } = require("leetcode-query");
const { fetchUpstream, DEFAULT_TIMEOUT_MS } = require("../../utils/httpClient");
const { getSolvedProblems, syncSolvedProblems } = require("../solvedProblemService");
const { getLastNDates, safeDay } = require("../../utils/dates");

const { leetcodeJourney } = require("../journey");

let clientPromise;
function getLCClient() {
    if (!clientPromise) {
        fetcher.set(async (url, options) => {
            const response = await fetchUpstream(url, { ...options, signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS) }, { retry: true });
            if (response.status === 403 && options?.method === "POST") {
                await response.body?.cancel();
                throw Object.assign(new Error("LeetCode rejected its session"), { code: "LEETCODE_SESSION", status: 502 });
            }
            return response;
        });
        const credential = new Credential();
        clientPromise = credential.init().then(() => new LeetCode(credential)).catch((error) => {
            clientPromise = undefined;
            throw error;
        });
    }
    return clientPromise;
} 

async function withLCClient(load) {
    const pending = getLCClient();
    try {
        return await load(await pending);
    } catch (error) {
        if (error.code !== "LEETCODE_SESSION") throw error;
        if (clientPromise === pending) clientPromise = undefined;
        return load(await getLCClient());
    }
}
const { handleKey } = require("../../utils/helpers");
const statsCache = createTtlCache({ shouldCache: (stats) => Object.values(stats.availability).every(Boolean) });
const problemDifficultyCache = new Map();

const RECENT_AC_QUERY = `query recentAcSubmissions($username: String!, $limit: Int!) {

  recentAcSubmissionList(username: $username, limit: $limit) {
    id
    title
    titleSlug
    timestamp
  }
}`;

function normalizeRatingHistory(history) {
    if (!Array.isArray(history)) return [];

    return history
        .filter((contest) => contest.attended && contest.rating != null && contest.contest?.startTime != null)
        .map((contest) => ({
            date: safeDay(contest.contest.startTime),
            rating: Number(contest.rating),
        }))
        .filter((contest) => contest.date !== null && Number.isFinite(contest.rating))
        .sort((a, b) => a.date.localeCompare(b.date));
}



async function fetchContestInfo(handle) {
    try {
        return await withLCClient((client) => client.user_contest_info(handle));
    } catch (error) {
        console.warn("leetcode contest info unavailable for", handle, "-", error.message);
        return undefined;
    }
}

async function fetchProblemDifficulties(slugs) {
    const uncachedSlugs = [...new Set(slugs)].filter(
        (slug) => slug && !problemDifficultyCache.has(slug),
    );

    for (let offset = 0; offset < uncachedSlugs.length; offset += 10) {
        const batch = uncachedSlugs.slice(offset, offset + 10);
        const variables = {};
        const variableDefinitions = batch.map((slug, index) => {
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
                const difficulty = response?.data?.[`problem${index}`]?.difficulty;
                if (["Easy", "Medium", "Hard"].includes(difficulty)) problemDifficultyCache.set(slug, difficulty);
            });
        } catch (error) {
            console.warn("leetcode problem difficulty lookup unavailable:", error.message);
        }
    }

    return new Map(
        slugs.map((slug) => [slug, problemDifficultyCache.get(slug) ?? null]),
    );
}


async function fetchRecentAccepted(handle, fallbackSubmissions) {
    let accepted = [];

    try {
        const res = await withLCClient((client) => client.graphql({
            query: RECENT_AC_QUERY,
            variables: { username: handle, limit: 50 },
        }));
        accepted = res?.data?.recentAcSubmissionList || [];
    } catch (error) {
        console.warn("leetcode recent AC list unavailable for", handle, "-", error.message);
    }

    if (!accepted.length) {
        accepted = (fallbackSubmissions || []).filter((s) => s.statusDisplay === "Accepted");
    }

    const unique = new Map();
    accepted.forEach((submission) => {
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

async function getCompleteUserData(handle) {
    const [user, contestInfo] = await Promise.all([
        withLCClient((client) => client.user(handle)),
        fetchContestInfo(handle),
    ]);

    if (!user?.matchedUser) {
        throw Object.assign(new Error(`LeetCode user "${handle}" not found`), { status: 404 });
    }

    const { matchedUser, recentSubmissionList } = user;
    const contestRanking = contestInfo?.userContestRanking;
    const ratingValue = contestRanking?.rating;
    const ratingNumber = ratingValue == null || ratingValue === "" ? null : Number(ratingValue);
    const rating = Number.isFinite(ratingNumber) ? ratingNumber : null;

    const counts = matchedUser.submitStats?.acSubmissionNum || [];
    const find = (level) => counts.find((c) => c.difficulty === level)?.count ?? 0;

    const easySolved = find("Easy");
    const mediumSolved = find("Medium");
    const hardSolved = find("Hard");
   
    
    const totalSolved = find("All") || easySolved + mediumSolved + hardSolved;

    const ratingHistory = normalizeRatingHistory(contestInfo?.userContestRankingHistory);
    const recentProblems = await fetchRecentAccepted(handle, recentSubmissionList);
    await syncSolvedProblems("leetcode", handle, recentProblems);
    const problems = getSolvedProblems("leetcode", handle);
    const difficulties = new Map(problems.map(({ id, difficulty }) => [id, difficulty]));
    const recentSubmissions = Array.isArray(recentSubmissionList) ? recentSubmissionList : [];
    const missingSlugs = recentSubmissions
        .filter((submission) => submission.statusDisplay === "Accepted" &&
            !submission.difficulty && !difficulties.get(submission.titleSlug))
        .map((submission) => submission.titleSlug);
    const missingDifficulties = await fetchProblemDifficulties(missingSlugs);
    let submissionCalendar = matchedUser.submissionCalendar;
    if (typeof submissionCalendar === "string") {
        try {
            submissionCalendar = JSON.parse(submissionCalendar);
        } catch (error) {
            console.warn("leetcode submission calendar is invalid for", handle, "-", error.message);
            submissionCalendar = null;
        }
    }
    if (!submissionCalendar || typeof submissionCalendar !== "object" || Array.isArray(submissionCalendar)) {
        submissionCalendar = null;
    }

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

function getLCStats(handle: string, options?: RefreshOptions) {
  return statsCache.get(handleKey(handle), () => getCompleteUserData(String(handle).trim()), options);
}

async function getLCRatingHistory(handle) {
    const stats = await getLCStats(handle);
    if (!stats.availability.contest) {
        throw Object.assign(new Error("LeetCode contest history is unavailable"), { status: 502 });
    }
    return stats.ratingHistory;
}

async function getLCAcceptedActivity(handle, days = 7) {
    const stats = await getLCStats(handle);
    const dates = new Set(getLastNDates(days));
    const acceptedByDate = new Map();

    for (const submission of stats.recentSubmissionList || []) {
        const date = safeDay(submission.timestamp);
        if (submission.statusDisplay !== "Accepted" || !date || !dates.has(date)) continue;

        if (!acceptedByDate.has(date)) acceptedByDate.set(date, new Set());
        acceptedByDate.get(date).add(submission.titleSlug || submission.title);
    }

    return [...acceptedByDate.entries()].map(([date, problems]) => ({
        date,
        accepted: problems.size,
    }));
}

module.exports = { getLCStats, getLCRatingHistory, getLCAcceptedActivity };
