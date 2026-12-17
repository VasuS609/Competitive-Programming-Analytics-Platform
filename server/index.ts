const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const rateLimit = require("express-rate-limit");

import type { NextFunction, Request, Response } from "express";
import { errorDetails } from "./types";

dotenv.config({ path: [require("node:path").join(__dirname, "..", ".env"), ".env"], quiet: true });

const app = express();
const PORT = Number(process.env.PORT || 5000);

const IS_PROD = process.env.NODE_ENV === "production";
const onVercel = process.env.VERCEL === "1";
const trustedProxyHops = Number(process.env.TRUST_PROXY_HOPS || (onVercel ? 1 : 0));
if (!Number.isSafeInteger(trustedProxyHops) || trustedProxyHops < 0) {
  throw new Error("TRUST_PROXY_HOPS must be a nonnegative integer");
}
if (trustedProxyHops > 0) app.set("trust proxy", trustedProxyHops);

const origins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

let allowedOrigins: string[];

if (origins.length) {
  allowedOrigins = origins;
} else if (onVercel) {
  allowedOrigins = [];
} else if (IS_PROD) {
  console.error(
    "[startup] CLIENT_ORIGIN is not set. Set it to the allowed client URL(s) before running in production.",
  );

  process.exit(1);
} else {
  allowedOrigins = ["http://localhost:5173"];
}

const allowOrigin = cors({ origin: true });
app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.get("origin");
  const sameDeployment = onVercel && origin === `https://${req.get("host")}`;
  if (!origin || sameDeployment || allowedOrigins.includes(origin)) {
    return allowOrigin(req, res, next);
  }
  next(Object.assign(new Error("Origin is not allowed"), { status: 403 }));
});

app.get("/api/health", (_req: Request, res: Response) => res.json({ status: "ok" }));

app.use("/api", rateLimit({ windowMs: 60 * 1000, limit: 60 }));
app.use("/api", express.json());

// --- Routes ---

app.use("/api", require("./routes/platformRouter"));
app.use("/api/graphs", require("./routes/graphs"));
app.use("/api/heatmap", require("./routes/heatmap"));
app.use("/api/metrics", require("./routes/metrics"));

// --- 404 ---
app.use((_req: Request, res: Response) => res.status(404).json({ error: "Endpoint not found" }));

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  // eslint-disable-line no-unused-vars
  const err = errorDetails(error);

  console.error("[Error]", err);

  const status = err.status || 500;

  if (Number.isFinite(err.retryAfter)) res.set("Retry-After", String(err.retryAfter));

  const message =
    err.isUserFacing || [400, 403, 404, 429].includes(status)
      ? err.message
      : status === 504
        ? "The upstream service timed out"
        : status === 502 || status === 503
          ? "The upstream service is unavailable"
          : "Internal server error";

  res.status(status).json({ error: message });
});

// --- Server startup ---
let server;

if (require.main === module) {
  server = app.listen(PORT, () => {
    console.log(`[server] Listening on port ${PORT}`);
  });

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(
        `[startup] Port ${PORT} is already in use. Set a different PORT in .env or stop the conflicting process.`,
      );
    } else {
      console.error("[startup] Server error:", err.message);
    }
    process.exit(1);
  });
}

module.exports = app; // exported for tests
module.exports.server = server;
