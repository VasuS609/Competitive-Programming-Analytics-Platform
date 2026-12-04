import test from "node:test";
import assert from "node:assert/strict";
import { readJsonResponse } from "../src/api.ts";
import { isHeatmapResponse } from "../src/heatmapResponse.ts";

test("HTTP success containing HTML is an API error", async () => {
  await assert.rejects(readJsonResponse(new Response("<html></html>")), /invalid JSON/);
});

test("rate limiting preserves a provider message or the HTTP status", async () => {
  await assert.rejects(
    readJsonResponse(Response.json({ error: "Retry in a minute" }, { status: 429 })),
    /Retry in a minute/,
  );
  await assert.rejects(
    readJsonResponse(new Response("Too many requests", { status: 429 })),
    /HTTP 429/,
  );
});

test("heatmap payloads require all data that the dashboard reads", () => {
  const heatmap = {
    daily: [{ date: "2026-12-01", total: 0, platforms: {}, partial: true }],
    totals: { cp: 0, dsa: 0, dev: 0, total: 0 },
    activeDays: 0,
    streak: { current: 0, longest: 0 },
    errors: {},
  };
  assert.equal(isHeatmapResponse(heatmap), true);
  assert.equal(isHeatmapResponse({ ...heatmap, totals: {} }), false);
  assert.equal(isHeatmapResponse({ ...heatmap, daily: [null] }), false);
  assert.equal(isHeatmapResponse({}), false);
});
