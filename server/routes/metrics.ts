const router = require("express").Router();
const { validateHandle } = require("../utils/validateHandle");
const { range } = require("../services/metrics/config");
const { getProgress } = require("../services/metrics/progress");
const { canRefreshProvider } = require("../utils/providerAccess");
import type { NextFunction, Request, Response } from "express";
import type { Platform } from "../types";
import { isRecord } from "../types";

function plainObject(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Object.getPrototypeOf(value) === Object.prototype;
}

router.post("/progress", async (req: Request, res: Response, next: NextFunction) => {
  if (!plainObject(req.body) || !plainObject(req.body.profiles)) {
    return next({ status: 400, message: "profiles must be a plain object" });
  }
  const { weeks: rawWeeks = range.defaultWeeks, profiles } = req.body as {
    weeks?: unknown;
    profiles: Record<string, unknown>;
  };
  const weeks = rawWeeks;
  if (!Number.isInteger(weeks) || weeks < range.minWeeks || weeks > range.maxWeeks) {
    return next({
      status: 400,
      message: `weeks must be an integer from ${range.minWeeks} to ${range.maxWeeks}`,
    });
  }
  const handles: Partial<Record<Platform, string>> = {};
  for (const [platform, handle] of Object.entries(profiles)) {
    if (!["codeforces", "leetcode", "github"].includes(platform)) {
      return next({ status: 400, message: "Unsupported profile platform" });
    }
    handles[platform as Platform] = validateHandle(handle);
  }
  res.set("Cache-Control", "private, no-store");
  res.json(await getProgress(handles, weeks, { allowGithubToken: canRefreshProvider(req) }));
});

module.exports = router;
