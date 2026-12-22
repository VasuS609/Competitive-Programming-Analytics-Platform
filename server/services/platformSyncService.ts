import { invalidateHistory } from "./metrics/history";
import { invalidateUpsolving } from "./upsolving/upsolving";
const { getPlatformService, getSupportedPlatforms } = require("./platformServices");
import { isRecord } from "../types";

async function syncPlatform(handle: string, platform: string) {
  const normalizedPlatform = String(platform).trim().toLowerCase();
  const normalizedHandle = String(handle).trim();

  if (!getSupportedPlatforms().has(normalizedPlatform)) {
    throw Object.assign(new Error(`Platform '${normalizedPlatform}' is not supported`), {
      status: 404,
    });
  }

  if (!normalizedHandle) {
    throw Object.assign(new Error("A platform handle is required"), { status: 400 });
  }

  const statsService = getPlatformService(normalizedPlatform, "stats");
  if (!statsService) {
    throw Object.assign(new Error(`Stats are not supported for '${normalizedPlatform}'`), {
      status: 404,
    });
  }

  // Pass forceRefresh so sync always fetches live data, bypassing any cache.
  const stats = await statsService(normalizedHandle, { forceRefresh: true });

  const { invalidateHeatmapCache } = require("./heatmapService");
  invalidateHeatmapCache(normalizedPlatform, normalizedHandle);
  invalidateHistory(normalizedPlatform, normalizedHandle);
  invalidateUpsolving(normalizedPlatform, normalizedHandle);

  const problems = isRecord(stats) && Array.isArray(stats.problems) ? stats.problems : [];
  const repositories =
    isRecord(stats) && Array.isArray(stats.repositories) ? stats.repositories : [];
  const totalSolved = isRecord(stats) ? (stats.problemSolved ?? stats.totalSolved) : undefined;

  return {
    platform: normalizedPlatform,
    handle: normalizedHandle,
    syncedCount: normalizedPlatform === "github" ? repositories.length : problems.length,
    totalSolved: typeof totalSolved === "number" ? totalSolved : null,
    problems,
    syncedAt: new Date().toISOString(),
  };
}

module.exports = { syncPlatform };
