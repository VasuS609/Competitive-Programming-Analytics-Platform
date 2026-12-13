import test from "node:test";
import assert from "node:assert/strict";
import { zoom, activityPoints, ratingPoints } from "../src/features/Dashboards/progress/history.ts";
import { completed, type Goal } from "../src/features/Dashboards/progress/goals.ts";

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
