const router = require("express").Router();
const { getHeatmap, parseMonths, PLATFORMS } = require("../services/heatmapService");
const { validateHandle } = require("../utils/validateHandle");
import type { NextFunction, Request, Response } from "express";
import type { Platform } from "../types";
import { errorDetails } from "../types";

router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
   
    const handles: Partial<Record<Platform, string>> = {};

    for (const platform of PLATFORMS as Platform[]) {
      const raw = req.query[platform];
      if (!raw) continue;
      try {
        handles[platform] = validateHandle(String(raw));
      } catch {
      
      }
    }
    return res.json(await getHeatmap(handles, parseMonths(req.query.months)));
  } catch (error) {
    const err = errorDetails(error);
    return next({ status: err.status || 502, message: err.message || "Failed to build activity heatmap" });
  }
});

module.exports = router;
