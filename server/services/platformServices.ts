const { getLCStats } = require("./leetcode/lcService");
const { getLeetcodeSubmissionCalendar } = require("./leetcode/lcSubmissionsCalendar");
const { getLCRatingHistory } = require("./leetcode/lcRating");
const { getLeetcodeActivity } = require("./activityService");

const { getCodeforcesSubmissionCalendar } = require("./codeforces/cfSubmissionsCalendar");
const { getCFStats } = require("./codeforces/cfService");
const { fetchRatingHistory: getCodeforcesRatingHistory } = require("./codeforces/cfRating");
const { getCodeforcesActivity } = require("./activityService");

const { getGithubStats, getGithubSubmissionCalendar } = require("./github/githubService");
const { getGithubActivity } = require("./activityService");
import type { Platform } from "../types";
import type { RefreshOptions } from "../utils/ttlCache";

type Service = (handle: string, option?: number | RefreshOptions) => Promise<unknown>;
type PlatformServices = Record<
  Platform,
  Record<"stats" | "submissions" | "rating" | "activity", Service>
>;

const PLATFORM_REGISTRY: PlatformServices = {
  codeforces: {
    stats: (handle, option) => getCFStats(handle, typeof option === "object" ? option : undefined),
    submissions: (handle, days) =>
      getCodeforcesSubmissionCalendar(handle, typeof days === "number" ? days : undefined),
    rating: (handle) => getCodeforcesRatingHistory(handle),
    activity: (handle, days) =>
      getCodeforcesActivity(handle, typeof days === "number" ? days : undefined),
  },

  leetcode: {
    stats: (handle, option) => getLCStats(handle, typeof option === "object" ? option : undefined),
    submissions: (handle, days) =>
      getLeetcodeSubmissionCalendar(handle, typeof days === "number" ? days : undefined),
    rating: (handle) => getLCRatingHistory(handle),
    activity: (handle, days) =>
      getLeetcodeActivity(handle, typeof days === "number" ? days : undefined),
  },

  github: {
    stats: (handle, option) =>
      getGithubStats(handle, typeof option === "object" ? option : undefined),
    submissions: (handle, days) =>
      getGithubSubmissionCalendar(handle, typeof days === "number" ? days : undefined),
    activity: (handle, days) =>
      getGithubActivity(handle, typeof days === "number" ? days : undefined),
    rating: async () => [],
  },
};

function getPlatformService(
  platform: string,
  type: keyof PlatformServices[Platform],
): Service | undefined {

  return Object.hasOwn(PLATFORM_REGISTRY, platform)
    ? PLATFORM_REGISTRY[platform as Platform][type]
    : undefined;
    
}

function getSupportedPlatforms() {
  return new Set(Object.keys(PLATFORM_REGISTRY));
}

module.exports = { getPlatformService, getSupportedPlatforms, PLATFORM_REGISTRY };
