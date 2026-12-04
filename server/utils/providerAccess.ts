const { createHash, timingSafeEqual } = require("node:crypto");
import type { Request } from "express";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function canRefreshProvider(req: Request): boolean {
  const expected = process.env.PROVIDER_ACCESS_TOKEN?.trim();
  if (expected) {
    const authorization = req.get("authorization") || "";
    return timingSafeEqual(digest(authorization), digest(`Bearer ${expected}`));
  }
  const address = req.socket.remoteAddress;
  return (
    process.env.NODE_ENV !== "production" &&
    !req.get("forwarded") &&
    !req.get("x-forwarded-for") &&
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address ?? "")
  );
}

module.exports = { canRefreshProvider };
