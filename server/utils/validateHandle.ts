const HANDLE_RE = /^[A-Za-z0-9_.-]{1,40}$/;

import type { NextFunction, Request, Response } from "express";
import { errorDetails } from "../types";

function validateHandle(raw: unknown): string {
  const handle = typeof raw === "string" ? raw.trim() : "";

  if (!handle) {
    throw Object.assign(new Error("Handle is required"), { status: 400 });
  }
  if (handle.length > 40) {
    throw Object.assign(new Error("Handle must not exceed 40 characters"), { status: 400 });
  }
  if (!HANDLE_RE.test(handle) || handle === "." || handle === "..") {
    throw Object.assign(
      new Error("Handle may only contain letters, digits, underscores, hyphens and dots"),
      { status: 400 },
    );
  }
  return handle;
}

function validateHandleMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    req.params.handle = validateHandle(req.params.handle);
    next();
  } catch (error) {
    const err = errorDetails(error);

    res.status(err.status || 400).json({ error: err.message });
  }
}

module.exports = { validateHandle, validateHandleMiddleware };
