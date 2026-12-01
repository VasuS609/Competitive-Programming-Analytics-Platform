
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


const PLATFORM_REGISTRY = {
  codeforces: {
    stats: getCFStats,
    submissions: getCodeforcesSubmissionCalendar,
    rating: getCodeforcesRatingHistory,
    activity: getCodeforcesActivity,
  },

  leetcode: {
    stats: getLCStats,
    submissions: getLeetcodeSubmissionCalendar,
    rating: getLCRatingHistory,
    activity: getLeetcodeActivity,
  },

  github: {
    stats: getGithubStats,
    submissions: getGithubSubmissionCalendar,
    activity: getGithubActivity,
    rating: async () => [],
  },

};

function getPlatformService(platform, type) {
  return Object.hasOwn(PLATFORM_REGISTRY, platform) ? PLATFORM_REGISTRY[platform][type] : undefined;
}


function getSupportedPlatforms() {
  return new Set(Object.keys(PLATFORM_REGISTRY));
}

module.exports = { getPlatformService, getSupportedPlatforms, PLATFORM_REGISTRY };
