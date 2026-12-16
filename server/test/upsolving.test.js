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

test("Codeforces standings use only the contest id and include practice solves", async t => {
  const { getUpsolving } = require("../services/upsolving");
  t.mock.method(globalThis, "fetch", async url => {
    if (url.includes("user.status")) return Response.json({
      status: "OK",
      result: [
        { contestId: 55, problem: { index: "A" }, author: { participantType: "CONTESTANT" } },
        { contestId: 55, problem: { index: "A" }, verdict: "OK" },
      ],
    });
    assert.equal(url, "https://codeforces.com/api/contest.standings?contestId=55");
    return Response.json({
      status: "OK", result: {
        contest: { name: "Fixture", phase: "FINISHED" },
        problems: [{ index: "A", name: "Alpha" }, { index: "B", name: "Beta" }],
      },
    });
  });
  const data = await getUpsolving("codeforces", "upsolve-fixture", "");
  assert.equal(data.solved, 1);
  assert.deepEqual(data.problems.map(row => row.name), ["B. Beta"]);
});

test("LeetCode retains the recorded score when standings are unavailable", async t => {
  const { Credential, LeetCode } = require("leetcode-query");
  const { getUpsolving } = require("../services/upsolving");
  t.mock.method(Credential.prototype, "init", async () => {});
  t.mock.method(LeetCode.prototype, "user_contest_info", async () => ({
    userContestRankingHistory: [{
      attended: true, ranking: 5, problemsSolved: 2, totalProblems: 4,
      contest: { title: "Weekly Contest 100", startTime: 1700000000 },
    }],
  }));
  t.mock.method(globalThis, "fetch", async () => new Response("Unavailable", { status: 403 }));
  const result = await getUpsolving("leetcode", "lc-upsolve", "");
  assert.deepEqual(result.contestScore, { solved: 2, total: 4 });
  assert.equal(result.total, undefined);
  assert.deepEqual(result.problems, []);
});
