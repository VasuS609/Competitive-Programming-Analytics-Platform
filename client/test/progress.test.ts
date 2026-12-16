import test from "node:test";
import assert from "node:assert/strict";
import { zoom, activityPoints, ratingPoints } from "../src/features/Dashboards/progress/history.ts";
import { completed, planKey, type Goal } from "../src/features/Dashboards/progress/goals.ts";

test("activity preserves unknown coverage and fills known empty days", () => {
  const days = activityPoints({
    codeforces: { counts: { "2026-01-01": 3 }, unit: "submissions" },
    github: { counts: {}, unit: "pushes", from: "2026-01-03" },
  }, "2026-01-03");
  assert.equal(days.length, 3);
  assert.equal(days[0].github, undefined);
  assert.equal(days[1].codeforces, 0);
  assert.equal(days[2].github, 0);
});

test("wheel zoom stays anchored and reaches a single day", () => {
  assert.deepEqual(zoom(90, 0, 90, .5, 1), { start: 45, size: 45 });
  assert.deepEqual(zoom(90, 88, 2, .6, 1), { start: 89, size: 1 });
  assert.deepEqual(zoom(90, 2, 64, 2, .5), { start: 0, size: 90 });
});

test("ratings align on shared dates without inventing missing contests", () => {
  assert.deepEqual(ratingPoints({
    codeforces: [{ date: "2026-02-01", rating: 1210 }],
    leetcode: [{ date: "2026-01-01", rating: 1600 }, { date: "2026-02-01", rating: 1610.3 }],
  }), [
    { date: "2026-01-01", leetcode: 1600 },
    { date: "2026-02-01", codeforces: 1210, leetcode: 1610 },
  ]);
});

test("automatic and manual counts do not double-count the same progress", () => {
  const goal: Goal = { id: "1", title: "Practice", done: 1, target: 3, track: "rating", rating: 1400 };
  assert.equal(completed(goal, { codeforces: {
    counts: {}, unit: "submissions", solves: [1400, 1200, 1400].map(rating => ({ name: "A", rating })),
  } }), 2);
  assert.equal(completed({ ...goal, done: 0, track: "daily", target: 1 }, {
    leetcode: { counts: {}, unit: "submissions", solves: [{ name: "Daily", daily: true }] },
  }), 1);
});

test("daily plans follow profile identity and UTC date", () => {
  const handles = { codeforces: "User", leetcode: "", github: "" };
  const key = planKey("2026-12-15", handles);
  assert.equal(key, planKey("2026-12-15", { ...handles, codeforces: "user" }));
  assert.notEqual(key, planKey("2026-12-15", { ...handles, github: "second" }));
  assert.notEqual(key, planKey("2026-12-16", handles));
});

test("truncated push history retains observations without implying full coverage", () => {
  const days = activityPoints({
    github: { counts: { "2026-01-01": 3 }, unit: "pushes", from: "2026-01-03" },
  }, "2026-01-03");
  assert.deepEqual(days.map(day => day.github), [3, undefined, 0]);
});

import { firstActive, observedStreak, plotRows } from "../src/features/Dashboards/progress/plotRows.ts";

test("activity chart trims leading blanks and preserves partial weeks and unknown sources", () => {
  const points = activityPoints({
    codeforces: { from: "2026-01-01", counts: { "2026-01-03": 7, "2026-01-10": 3 }, unit: "submissions" },
    github: { counts: { "2026-01-10": 4 }, unit: "pushes" },
  }, "2026-01-11");
  const history = firstActive(points, ["codeforces", "github"]);
  const weeks = plotRows(history, ["codeforces", "github"], 0, history.length, true);
  assert.deepEqual(weeks, [
    { date: "2026-01-03", end: "2026-01-09", codeforces: 7, average: 1 },
    { date: "2026-01-10", end: "2026-01-11", codeforces: 3, github: 4, average: 1 },
  ]);
  assert.equal(plotRows(history, ["codeforces"], 7, 1, false)[0].average, 3 / 7);
  assert.equal(observedStreak(points, ["github"]), 1);
  assert.equal(firstActive(points, ["leetcode"]).length, 0);
});
