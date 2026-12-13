const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const { getPlatformService } = require("../services/platformServices");
const { parseSubmissionDays, normalizeStats, normalizeProblem } = require("../utils/helpers");
const { syncPlatform } = require("../services/platformSyncService");
const { validateHandleMiddleware } = require("../utils/validateHandle");
const { canRefreshProvider } = require("../utils/providerAccess");
const { handleKey } = require("../utils/helpers");
import type { NextFunction, Request, Response } from "express";
import { errorDetails, isRecord } from "../types";

function platformName(req: Request): string {
  return String(req.params.platform).toLowerCase();
}

const syncRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  message: { error: "Too many sync requests; please wait a minute before retrying." },
});

const syncCooldown = new Map();
const SYNC_COOLDOWN_MS = 60 * 1000;
const SYNC_FAILURE_COOLDOWN_MS = 5000;

function checkSyncCooldown(req: Request, res: Response, next: NextFunction): Response | void {
  const key = `${platformName(req)}:${handleKey(req.params.handle)}`;

  const availableAt = syncCooldown.get(key) || 0;

  if (availableAt === Infinity) {
    return res
      .set("Retry-After", "1")
      .status(429)
      .json({ error: "This profile is already refreshing." });
  }
  if (availableAt > Date.now()) {
    const retryAfter = Math.ceil((availableAt - Date.now()) / 1000);
    return res
      .set("Retry-After", String(retryAfter))
      .status(429)
      .json({
        error: `This handle was synced recently. Please wait ${retryAfter}s before syncing again.`,
      });
  }
  next();
}

function releaseSync(key: string, delay: number): void {
  const availableAt = Date.now() + delay;
  syncCooldown.set(key, availableAt);
  setTimeout(() => {
    if (syncCooldown.get(key) === availableAt) syncCooldown.delete(key);
  }, delay).unref();
}

router.get(
  "/:platform/stats/:handle",
  validateHandleMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    const platform = platformName(req);
    const service = getPlatformService(platform, "stats");

    if (!service) return res.status(404).json({ error: `Platform '${platform}' is not supported` });

    try {
      const data = await service(req.params.handle);
      if (platform === "leetcode" && req.query.view === "journey") {
        const { getHistory } = require("../services/metrics/history");
        const { leetcodeJourney } = require("../services/journey");
        const history = await getHistory(platform, req.params.handle, false).catch(() => null);
        const journey = leetcodeJourney(
          data.recentSubmissions, data.submissionCalendar, data.ratingHistory,
          Object.keys(history?.counts ?? {}),
        );
        return res.json({ platform, handle: req.params.handle, journey });
      }
      if (platform === "codeforces" && req.query.view === "summary") {
        const { username, rank, rating, problemSolved, journey } = isRecord(data) ? data : {};
        return res.json({
          platform,
          handle: username,
          username,
          rank,
          rating,
          problemSolved,
          journey,
        });
      }
      return res.json(normalizeStats(platform, data, req.params.handle));
    } catch (error) {
      const err = errorDetails(error);
      return next({
        status: err.status || 502,
        message: err.message || "Failed to fetch platform stats",
      });
    }
  },
);

router.get(
  "/codeforces/problems/:handle",
  validateHandleMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    const page = Number(req.query.page ?? 1);
    const size = Number(req.query.size ?? 10);
    if (!Number.isSafeInteger(page) || page < 1 || ![10, 20].includes(size)) {
      return res.status(400).json({ error: "Invalid problem page" });
    }
    try {
      const statsService = getPlatformService("codeforces", "stats");
      if (!statsService) return res.status(404).json({ error: "Codeforces stats are unavailable" });
      const stats = await statsService(req.params.handle);
      const problems = isRecord(stats) && Array.isArray(stats.problems) ? stats.problems : [];
      const current = Math.min(page, Math.max(1, Math.ceil(problems.length / size)));
      const start = (current - 1) * size;
      return res.json(problems.slice(start, start + size).map(normalizeProblem));
    } catch (error) {
      const err = errorDetails(error);
      return next({
        status: err.status || 502,
        message: err.message || "Failed to fetch solved problems",
      });
    }
  },
);

router.get(
  "/:platform/upsolving/:handle",
  validateHandleMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    const platform = platformName(req);
    if (platform !== "codeforces" && platform !== "leetcode") return res.sendStatus(404);
    try {
      const { getUpsolving } = require("../services/upsolving");
      return res.json(
        await getUpsolving(platform, String(req.params.handle), String(req.query.contest || "")),
      );
    } catch (error) {
      const err = errorDetails(error);
      return next({ status: err.status || 502, message: err.message, retryAfter: err.retryAfter });
    }
  },
);

router.get(
  "/:platform/submissions/:handle",
  validateHandleMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    const platform = platformName(req);
    const service = getPlatformService(platform, "submissions");

    if (!service) return res.status(404).json({ error: `Platform '${platform}' is not supported` });

    try {
      return res.json(await service(req.params.handle, parseSubmissionDays(req.query.days)));
    } catch (error) {
      const err = errorDetails(error);
      return next({
        status: err.status || 502,
        message: err.message || "Failed to fetch submission history",
      });
    }
  },
);

router.get(
  "/:platform/rating/:handle",
  validateHandleMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    const platform = platformName(req);
    const service = getPlatformService(platform, "rating");

    if (!service) return res.status(404).json({ error: `Rating not supported for '${platform}'` });

    try {
      return res.json(await service(req.params.handle));
    } catch (error) {
      const err = errorDetails(error);
      return next({
        status: err.status || 502,
        message: err.message || "Failed to fetch rating history",
      });
    }
  },
);

router.get(
  "/:platform/activity/:handle",
  validateHandleMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    const platform = platformName(req);
    const service = getPlatformService(platform, "activity");

    if (!service)
      return res.status(404).json({ error: `Activity not supported for '${platform}'` });

    try {
      return res.json(
        await service(
          req.params.handle,
          [183, 365].includes(Number(req.query.days))
            ? Number(req.query.days)
            : parseSubmissionDays(req.query.days),
        ),
      );
    } catch (error) {
      const err = errorDetails(error);
      return next({
        status: err.status || 502,
        message: err.message || "Failed to fetch activity",
      });
    }
  },
);

router.post(
  "/:platform/sync/:handle",

  syncRateLimit,
  (req: Request, res: Response, next: NextFunction) => {
    if (!canRefreshProvider(req)) {
      return res.status(403).json({ error: "Profile refresh requires authorized access." });
    }
    next();
  },
  validateHandleMiddleware,
  checkSyncCooldown,

  async (req: Request, res: Response, next: NextFunction) => {
    const key = `${platformName(req)}:${handleKey(req.params.handle)}`;
    if (!getPlatformService(platformName(req), "stats")) {
      return res.status(404).json({ error: "Platform is not supported" });
    }
    syncCooldown.set(key, Infinity);

    try {
      const result = await syncPlatform(req.params.handle, req.params.platform);
      releaseSync(key, SYNC_COOLDOWN_MS);
      return res.json(result);
    } catch (error) {
      const err = errorDetails(error);
      releaseSync(key, SYNC_FAILURE_COOLDOWN_MS);

      return next({
        status: err.status || 502,
        retryAfter: err.retryAfter,
        message: err.message || "Failed to sync platform data",
      });
    }
  },
);

module.exports = router;
