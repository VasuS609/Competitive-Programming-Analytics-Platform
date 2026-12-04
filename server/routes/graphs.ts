const router = require("express").Router();

const { parseSubmissionDays } = require("../utils/helpers");
const { getLastNDates } = require("../utils/dates");
const { validateHandle } = require("../utils/validateHandle");
const { getCodeforcesActivity, getLeetcodeActivity } = require("../services/activityService");
import type { Request, Response } from "express";
import type { Platform } from "../types";
import { errorDetails, isRecord } from "../types";

const activitySources: Partial<
  Record<
    Platform,
    (
      handle: string,
      days: number,
    ) => Promise<{
      daily: Array<{
        date: string;
        submissions: number;
        acceptedSubmissions: number | null;
        nonAcceptedSubmissions: number | null;
      }>;
    }>
  >
> = {
  codeforces: getCodeforcesActivity,
  leetcode: getLeetcodeActivity,
};

router.post("/total-accepted", async (req: Request, res: Response) => {
  const days = parseSubmissionDays(req.body?.days);
  const profiles = isRecord(req.body) && isRecord(req.body.profiles) ? req.body.profiles : {};
  const dates: string[] = getLastNDates(days);
  const daily: Array<{
    date: string;
    submissions: number;
    accepted: number | null;
    nonAccepted: number | null;
  }> = dates.map((date) => ({ date, submissions: 0, accepted: null, nonAccepted: null }));
  const byDate = new Map(daily.map((row) => [row.date, row]));
  const handles = (
    Object.entries(activitySources) as Array<
      [Platform, NonNullable<(typeof activitySources)[Platform]>]
    >
  ).flatMap(([platform, fetchActivity]) => {
    const handle = profiles[platform];
    if (handle === "" || handle == null) return [];
    return [{ platform, handle: validateHandle(handle), fetchActivity }];
  });

  const statuses = await Promise.all(
    handles.map(async ({ platform, handle, fetchActivity }) => {
      try {
        const activity = await fetchActivity(handle, days);
        for (const row of activity.daily) {
          const day = byDate.get(row.date);
          if (!day) continue;
          day.submissions += row.submissions;
          if (platform === "codeforces") {
            day.accepted = row.acceptedSubmissions;
            day.nonAccepted = row.nonAcceptedSubmissions;
          }
        }
        return [platform, { ok: true }];
      } catch (error) {
        console.error(`[graphs] ${platform} failed:`, errorDetails(error).message);
        return [platform, { ok: false, error: "Activity is unavailable" }];
      }
    }),
  );

  res.json({ daily, platformStatus: Object.fromEntries(statuses) });
});

module.exports = router;
