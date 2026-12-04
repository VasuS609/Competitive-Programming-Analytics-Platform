const { getLCStats } = require("../leetcode/lcService");
const { getCFStats } = require("../codeforces/cfService");
const { fetchSubmissions } = require("../codeforces/cfTotalAccepted");
const { fetchRatingHistory } = require("../codeforces/cfRating");
const { getGithubContributions } = require("../github/githubContributions");
const { getGithubDailyPushes } = require("../github/githubService");
const { toUTCDateString } = require("../../utils/dates");
const rules = require("./config");
const { monday, baselineMedian, activeDays } = require("./weekly");
const { cpScore } = require("./cpScore");
const { devScore } = require("./devScore");
const { dsaScore } = require("./dsaScore");
import type { DateRange, MetricCoverage, MetricDay, MetricWeek, Platform } from "../../types";

type PlatformStatus = { ok: boolean; error?: string };
type ProgressScore = {
  daily: MetricDay[];
  weekly: MetricWeek[];
  coverage: MetricCoverage;
  baselineMedian?: number | null;
  [key: string]: unknown;
};
type ScoreFactory = (range: DateRange) => ProgressScore;
type Provider = (
  handle: string,
  historyRange: DateRange,
  status: Partial<Record<Platform, PlatformStatus>>,
  allowGithubToken: boolean,
) => Promise<ScoreFactory>;

function weekRange(weeks: number, to: string): DateRange {
  const start = new Date(monday(to) + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() - (weeks - 1) * rules.calendar.daysPerWeek);
  return { from: toUTCDateString(start), to };
}

const leetcode: Provider = async (handle) => {
  const stats = await getLCStats(handle);
  if (!stats.recentSubmissionsAvailable) throw new Error("Recent submissions unavailable");
  return (range) =>
    dsaScore(stats.recentSubmissions, { ...range, complete: false }) as ProgressScore;
};

const codeforces: Provider = async (handle, _historyRange, status) => {
  // Rating history controls the contest extras. Its failure does not invalidate
  // first solves weighted against the separately fetched current rating.
  const historyRequest = fetchRatingHistory(handle).catch(() => {
    status.codeforces = { ok: false, error: "Codeforces rated contest history unavailable" };
    return null;
  });
  const [submissions, stats, history] = await Promise.all([
    fetchSubmissions(handle),
    getCFStats(handle),
    historyRequest,
  ]);
  return (range) =>
    cpScore(submissions, typeof stats.rating === "number" ? stats.rating : null, history, {
      ...range,
      complete: true,
    }) as ProgressScore;
};

const github: Provider = async (handle, historyRange, status, allowGithubToken) => {
  let reason =
    "No GitHub token configured / public push activity is limited to 30 days and 300 events";
  if (!allowGithubToken && process.env.GITHUB_TOKEN?.trim()) {
    reason = "GitHub contribution details require authorized access.";
  }
  if (allowGithubToken && process.env.GITHUB_TOKEN?.trim()) {
    try {
      const {
        rows,
        complete,
        reason: limitation,
      } = await getGithubContributions(handle, historyRange);
      return (range) => devScore(rows, { ...range, complete, reason: limitation });
    } catch {
      reason =
        "GitHub contributions unavailable / public push activity is limited to 30 days and 300 events";
      status.github = { ok: false, error: "GitHub contributions unavailable" };
    }
  }
  let days: string[] = [];
  try {
    days = Object.keys(await getGithubDailyPushes(handle));
  } catch {
    status.github = { ok: false, error: "GitHub public events unavailable" };
    reason += ". Public events are also unavailable.";
  }
  return (range) => devScore(null, { ...range, complete: false, reason }, days) as ProgressScore;
};

async function getProgress(
  handles: Partial<Record<Platform, string>>,
  weeks: number,
  {
    now = new Date(),
    providers = { leetcode, codeforces, github },
    allowGithubToken = false,
  }: {
    now?: Date;
    providers?: Record<Platform, Provider>;
    allowGithubToken?: boolean;
  } = {},
) {
  const to = toUTCDateString(now);
  const range = weekRange(weeks, to);
  const historyRange = weekRange(Math.max(weeks, rules.calendar.baselineWeeks + 1), to);
  const platformStatus: Partial<Record<Platform, PlatformStatus>> = {};

  async function track(
    platform: Platform,
    unavailable: () => ProgressScore,
  ): Promise<ProgressScore> {
    const handle = handles[platform];
    if (handle) {
      try {
        const score = await providers[platform](
          handle,
          historyRange,
          platformStatus,
          allowGithubToken,
        );
        const result = score(range);
        const history = range.from === historyRange.from ? result : score(historyRange);
        result.baselineMedian = baselineMedian(history.weekly, to);
        platformStatus[platform] ??= { ok: true };
        return result;
      } catch {
        platformStatus[platform] = { ok: false, error: platform + " activity is unavailable" };
      }
    }
    const result = unavailable();
    result.coverage.reason = handle
      ? (platformStatus[platform]?.error ?? platform + " activity is unavailable")
      : "Connect your handle";
    result.baselineMedian = null;
    return result;
  }

  const [dsa, cp, dev] = await Promise.all([
    track("leetcode", () => dsaScore(null, range)),
    track("codeforces", () => cpScore(null, null, null, range)),
    track("github", () => devScore(null, range)),
  ]);
  const connected: MetricDay[][] = [];
  if (handles.leetcode) connected.push(dsa.daily);
  if (handles.codeforces) connected.push(cp.daily);
  if (handles.github) connected.push(dev.daily);
  return {
    range: { ...range, weeks },
    dsa,
    cp,
    dev,
    activeDays: activeDays(...(connected.length ? connected : [dsa.daily])),
    platformStatus,
    rules,
  };
}

module.exports = { getProgress };
