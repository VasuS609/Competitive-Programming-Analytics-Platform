import type { RefreshOptions } from "../../utils/ttlCache";
const { fetchJson } = require("../../utils/httpClient");
const { getLastNDates, toUTCDateString } = require("../../utils/dates");

const { githubJourney } = require("../journey");

const API_BASE = "https://api.github.com";

const GITHUB_HEADERS = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
};

const { handleKey } = require("../../utils/helpers");
const { createTtlCache } = require("../../utils/ttlCache");
const statsCache = createTtlCache();
const pushCache = createTtlCache();
const MAX_EVENT_PAGES = 3;

async function fetchGithub(path) {
  return fetchJson(`${API_BASE}${path}`, { headers: GITHUB_HEADERS });
}

async function fetchRepositories(userPath) {
  const repositories = new Map();
  for (let page = 1; ; page += 1) {
    const suffix = page === 1 ? "" : `&page=${page}`;
    const rows = await fetchGithub(`${userPath}/repos?per_page=100&sort=updated${suffix}`);
    if (!Array.isArray(rows)) throw new Error("Invalid GitHub repositories response");
    const previousSize = repositories.size;
    for (const repository of rows) repositories.set(repository.id, repository);
    if (rows.length < 100 || repositories.size === previousSize) return [...repositories.values()];
  }
}

function getGithubPushHistory(handle: string, options?: RefreshOptions) {

  return pushCache.get(handleKey(handle), async () => {

    const counts = {};
    const seen = new Set();
    let oldestEvent = null;
    let eventCount = 0;

    for (let page = 1; page <= MAX_EVENT_PAGES; page += 1) {
      
      const events = await fetchGithub(
        `/users/${encodeURIComponent(handle)}/events/public?per_page=100&page=${page}`,
      );

      if (!Array.isArray(events)) throw new Error("Invalid GitHub events response");
      eventCount += events.length;

      for (const event of events) {
        const date = toUTCDateString(event.created_at);
        if (!date) continue;
        if (!oldestEvent || date < oldestEvent) oldestEvent = date;
        if (event.id != null && seen.has(event.id)) continue;
        if (event.id != null) seen.add(event.id);
        if (event.type !== "PushEvent") continue;
        if (date) counts[date] = (counts[date] || 0) + 1;
      }

      if (events.length < 100) break;
    }
    let from = getLastNDates(30)[0];
    if (eventCount >= MAX_EVENT_PAGES * 100 && oldestEvent) {
      const afterOldest = new Date(oldestEvent + "T00:00:00Z");
      afterOldest.setUTCDate(afterOldest.getUTCDate() + 1);
      const nextDay = toUTCDateString(afterOldest);
      if (nextDay > from) from = nextDay;
    }
    return { counts, from };
  }, options);
}

async function getGithubDailyPushes(handle: string, options?: RefreshOptions) {
  return (await getGithubPushHistory(handle, options)).counts;
}

async function getGithubData(handle: string, options?: RefreshOptions) {
  const userPath = `/users/${encodeURIComponent(handle)}`;

  const [profile, repositories, counts] = await Promise.all([

    fetchGithub(userPath),
    fetchRepositories(userPath),
    getGithubDailyPushes(handle, options),
    
  ]);

  const pushesByDay = Object.fromEntries(getLastNDates(30).map((date) => [date, counts[date] || 0]));
  const totalPushes = Object.values(pushesByDay).reduce((total, count) => total + count, 0);

  const normalizedRepositories = (Array.isArray(repositories) ? repositories : []).map((repo) => ({
    id: repo.id,
    name: repo.full_name || repo.name,
    url: repo.html_url,
    description: repo.description,
    language: repo.language || "Unknown",
    stars: repo.stargazers_count || 0,
    forks: repo.forks_count || 0,
    updatedAt: repo.updated_at,
  }));

  const repoRows = Array.isArray(repositories) ? repositories : [];
  const complete = Number.isInteger(profile.public_repos) && repoRows.length === profile.public_repos;
  let oldest;
  if (!complete && repoRows.length) {
    // The detail table uses most recently updated repositories. A separate sorted
    // request finds the oldest visible one even if it falls outside that page.
    try {
      const result = await fetchGithub(userPath + "/repos?type=owner&sort=created&direction=asc&per_page=1");
      oldest = result?.[0];
    } catch {
      // Other dated records remain usable when this optional lookup fails.
      oldest = null;
    }
  }

  const data = {
    journey: githubJourney(profile, repoRows, complete, oldest),
    username: profile.login || handle,
    handle: profile.login || handle,
    name: profile.name || profile.login || handle,
    avatar: profile.avatar_url,
    bio: profile.bio,
    followers: profile.followers || 0,
    following: profile.following || 0,
    publicRepos: profile.public_repos || normalizedRepositories.length,
    repositories: normalizedRepositories,
    totalPushes,
    pushesByDay,
  };

  return data;
}

function getGithubStats(handle: string, options?: RefreshOptions) {
  return statsCache.get(handleKey(handle), () => getGithubData(handle, options), options);
}

async function getGithubSubmissionCalendar(handle, days = 7) {

  const counts = await getGithubDailyPushes(handle);

  return getLastNDates(days).map((date) => ({
    date,
    count: counts[date] || 0,
  }));

}

module.exports = { getGithubStats, getGithubSubmissionCalendar, getGithubDailyPushes, getGithubPushHistory };
