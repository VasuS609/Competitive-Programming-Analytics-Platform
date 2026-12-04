const { safeDay } = require("../utils/dates");
const { handleKey } = require("../utils/helpers");
import type { DateRange, Platform } from "../types";
import { errorDetails } from "../types";

type Counts = Record<string, number>;
type HeatmapRange = DateRange & { months: number };
type Source = Counts | { counts: Counts; from: string };
type Fetchers = Record<string, (handle: string, range: HeatmapRange) => Promise<Source>>;
type HeatmapDay = {
  date: string;
  total: number;
  cp: number;
  dsa: number;
  dev: number;
  platforms: Counts;
  partial?: boolean;
};
type CacheEntry = { expiresAt: number; promise: Promise<Source> };

const GROUPS = {
  cp: ["codeforces"],
  dsa: ["leetcode"],
  dev: ["github"],
};

const GROUP_OF = Object.fromEntries(
  Object.entries(GROUPS).flatMap(([group, platforms]) =>
    platforms.map((platform) => [platform, group as keyof typeof GROUPS]),
  ),
) as Record<Platform, keyof typeof GROUPS>;
const PLATFORMS = Object.keys(GROUP_OF);
const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map<string, CacheEntry>();

function bump(counts: Counts, date: string | null, amount: number): void {
  if (date && amount > 0) counts[date] = (counts[date] || 0) + amount;
}

async function codeforcesCounts(handle: string): Promise<Counts> {
  const { fetchSubmissions } = require("./codeforces/cfTotalAccepted");
  const counts: Counts = {};
  for (const submission of await fetchSubmissions(handle)) {
    bump(counts, safeDay(submission.creationTimeSeconds ?? Number.NaN), 1);
  }
  return counts;
}

async function leetcodeCounts(handle: string): Promise<Counts> {
  const { getLCStats } = require("./leetcode/lcService");
  const { submissionCalendar } = await getLCStats(handle);
  if (submissionCalendar == null) {
    throw Object.assign(new Error("LeetCode submission history is unavailable"), { status: 502 });
  }
  const { countLeetcodeSubmissions } = require("./leetcode/lcSubmissionsCalendar");
  return countLeetcodeSubmissions(submissionCalendar);
}

const defaultFetchers: Fetchers = {
  codeforces: codeforcesCounts,
  leetcode: leetcodeCounts,
  github: (handle) => require("./github/githubService").getGithubPushHistory(handle),
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
function formatDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}
function getRange(months: number, now = new Date()): HeatmapRange {
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
  return { months, from: formatDate(from), to: formatDate(to) };
}
function listDates(from: string, to: string): string[] {
  const dates = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end) {
    dates.push(formatDate(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}
function computeStreaks(daily: HeatmapDay[]): { current: number; longest: number } {
  let longest = 0;
  let running = 0;
  for (const day of daily) {
    running = day.total > 0 ? running + 1 : 0;
    longest = Math.max(longest, running);
  }
  let current = 0;
  let index = daily.length - 1;
  if (index >= 0 && daily[index].total === 0) index -= 1;
  for (; index >= 0 && daily[index].total > 0; index -= 1) current += 1;
  return { current, longest };
}
function buildHeatmap(
  countsByPlatform: Record<string, Source>,
  range: HeatmapRange,
  errors: Record<string, string> = {},
) {
  const dates = listDates(range.from, range.to);
  const totals = { cp: 0, dsa: 0, dev: 0, total: 0 };
  const daily = dates.map((date) => {
    const platforms: Counts = {};
    const row: HeatmapDay = { date, total: 0, cp: 0, dsa: 0, dev: 0, platforms };
    for (const [platform, source] of Object.entries(countsByPlatform)) {
      const coveredSource = source as { counts: Counts; from: string };
      const hasCoverage = typeof coveredSource.from === "string";
      if (hasCoverage && date < coveredSource.from) row.partial = true;
      const counts: Counts = hasCoverage ? coveredSource.counts : (source as Counts);
      const count = Number(counts[date]) || 0;
      if (!count) continue;
      platforms[platform] = count;
      const group = GROUP_OF[platform as Platform];
      row[group] += count;
      row.total += count;
    }
    if (Object.keys(errors).length) row.partial = true;
    for (const key of ["cp", "dsa", "dev", "total"] as const) totals[key] += row[key];
    return row;
  });
  return {
    range,
    loaded: Object.keys(countsByPlatform),
    errors,
    totals,
    activeDays: daily.filter((day) => day.total > 0).length,
    streak: computeStreaks(daily),
    daily,
  };
}
async function cachedCounts(
  platform: Platform,
  handle: string,
  range: HeatmapRange,
  fetchers: Fetchers,
): Promise<Source> {
  const key = `${platform}:${handleKey(handle)}`;
  const hit = cache.get(key);
  if (hit && Date.now() < hit.expiresAt) return hit.promise;

  const entry = { expiresAt: Infinity } as CacheEntry;
  entry.promise = Promise.resolve()
    .then(() => fetchers[platform](handle, range))
    .then((counts) => {
      entry.expiresAt = Date.now() + CACHE_TTL;
      return counts;
    })
    .catch((error) => {
      if (cache.get(key) === entry) cache.delete(key);
      throw error;
    });
  cache.delete(key);
  cache.set(key, entry);
  if (cache.size > 100) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return entry.promise;
}
async function getHeatmap(
  handles: Partial<Record<Platform, string>> = {},
  months = 3,
  { fetchers = defaultFetchers, now }: { fetchers?: Fetchers; now?: Date } = {},
) {
  const range = getRange(months, now);
  const requested: Array<[Platform, string]> = (PLATFORMS as Platform[])
    .map((platform) => [
      platform,
      typeof handles[platform] === "string" ? handles[platform].trim() : "",
    ])
    .map(([platform, handle]) => [platform as Platform, handle] as [Platform, string])
    .filter(([, handle]) => handle.length > 0);
  const results = await Promise.allSettled(
    requested.map(([platform, handle]) =>
      fetchers === defaultFetchers
        ? cachedCounts(platform, handle, range, fetchers)
        : fetchers[platform](handle, range),
    ),
  );
  const countsByPlatform: Record<string, Source> = {};
  const errors: Record<string, string> = {};
  results.forEach((result, index) => {
    const [platform] = requested[index];
    if (result.status === "fulfilled") countsByPlatform[platform] = result.value;
    else errors[platform] = errorDetails(result.reason).message || "Failed to load activity";
  });
  return buildHeatmap(countsByPlatform, range, errors);
}
function parseMonths(value: unknown): number {
  const months = Number(value);
  return Number.isInteger(months) ? Math.min(12, Math.max(1, months)) : 3;
}

function levelFor(count: number, max: number): number {
  if (!count || count <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
}

function invalidateHeatmapCache(platform?: Platform, handle?: string): void {
  for (const key of cache.keys()) {
    const [cachedPlatform, cachedHandle] = key.split(":");
    if (
      (!platform || cachedPlatform === platform) &&
      (!handle || cachedHandle === handleKey(handle))
    ) {
      cache.delete(key);
    }
  }
}

module.exports = {
  defaultFetchers,
  getHeatmap,
  buildHeatmap,
  getRange,
  parseMonths,
  levelFor,
  invalidateHeatmapCache,
  GROUPS,
  PLATFORMS,
};
