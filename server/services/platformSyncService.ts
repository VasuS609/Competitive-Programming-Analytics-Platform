const { getPlatformService, getSupportedPlatforms } = require("./platformServices");

async function syncPlatform(handle, platform) {
  const normalizedPlatform = String(platform).trim().toLowerCase();
  const normalizedHandle = String(handle).trim();

  if (!getSupportedPlatforms().has(normalizedPlatform)) {
    throw Object.assign(new Error(`Platform '${normalizedPlatform}' is not supported`), { status: 404 });
  }

  if (!normalizedHandle) {
    throw Object.assign(new Error("A platform handle is required"), { status: 400 });
  }

  const statsService = getPlatformService(normalizedPlatform, "stats");
  if (!statsService) {
    throw Object.assign(new Error(`Stats are not supported for '${normalizedPlatform}'`), { status: 404 });
  }

  // Pass forceRefresh so sync always fetches live data, bypassing any cache.
  const stats = await statsService(normalizedHandle, { forceRefresh: true });

  const { invalidateHeatmapCache } = require("./heatmapService");
  invalidateHeatmapCache(normalizedPlatform, normalizedHandle);

  const problems = stats.problems || [];

  return {
    platform: normalizedPlatform,
    handle: normalizedHandle,
    syncedCount: normalizedPlatform === "github" ? stats.repositories.length : problems.length,
    totalSolved: stats.problemSolved ?? stats.totalSolved ?? problems.length,
    problems,
    syncedAt: new Date().toISOString(),
  };
}

module.exports = { syncPlatform };
