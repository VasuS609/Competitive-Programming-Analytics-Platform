const test = require("node:test");
const assert = require("node:assert/strict");
const { queue } = require("../services/upsolving");
const { syncSolvedProblems, getSolvedProblems } = require("../services/solvedProblemService");

test("upsolving skips later accepts and adds two next unattempted questions", () => {
  const problems = ["A", "B", "C", "D", "E"].map((name) => ({
    name,
    attempted: ["A", "B"].includes(name),
    solved: name === "A",
  }));
  assert.deepEqual(
    queue(problems).map((p) => p.name),
    ["B", "C", "D"],
  );
});

test("refresh orders first solves by provider timestamp even when imported together", () => {
  const problems = [
    { id: "A", name: "Alpha", solvedAt: "2025-01-01T00:00:00Z" },
    { id: "Z", name: "Zulu", solvedAt: "2026-02-01T00:00:00Z" },
  ];
  syncSolvedProblems("codeforces", "sort-fixture", problems);
  syncSolvedProblems("codeforces", "sort-fixture", problems.slice().reverse());
  assert.deepEqual(
    getSolvedProblems("codeforces", "sort-fixture").map((problem) => problem.id),
    ["Z", "A"],
  );
});
