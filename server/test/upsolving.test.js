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
    if (url.includes("user.rating")) return Response.json({ status: "OK", result: [] });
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
        contest: { name: "Fixture", phase: "FINISHED", startTimeSeconds: 1700000000 },
        problems: [{ index: "A", name: "Alpha" }, { index: "B", name: "Beta" }],
      },
    });
  });
  const data = await getUpsolving("codeforces", "upsolve-fixture", "");
  assert.deepEqual(data.contests[0], { id: "55", name: "Fixture", date: "2023-11-14" });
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
  t.mock.method(LeetCode.prototype, "graphql", async () => ({ data: { contest: null } }));
  t.mock.method(globalThis, "fetch", async () => new Response("Unavailable", { status: 403 }));
  const result = await getUpsolving("leetcode", "lc-upsolve", "");
  assert.deepEqual(result.contestScore, { solved: 2, total: 4 });
  assert.equal(result.total, undefined);
  assert.deepEqual(result.problems, []);
});

function mockContest(t, recentSubmissionList = []) {
  const { Credential, LeetCode } = require("leetcode-query");
  t.mock.method(Credential.prototype, "init", async () => {});
  t.mock.method(LeetCode.prototype, "user_contest_info", async () => ({
    userContestRankingHistory: [
      { attended: true, ranking: 30, problemsSolved: 2, totalProblems: 4,
        contest: { title: "Weekly Contest 100", startTime: 1700000000 } },
      { attended: true, ranking: 2, problemsSolved: 4, totalProblems: 4,
        contest: { title: "Weekly Contest 101", startTime: 1700604800 } },
    ],
  }));
  t.mock.method(LeetCode.prototype, "user", async () => ({ matchedUser: {}, recentSubmissionList }));
  t.mock.method(LeetCode.prototype, "graphql", async ({ query }) => {
    if (!query.includes("ContestQuestions")) return { data: {} };
    const questions = ["one", "two", "three", "four"].map(title => ({ title, titleSlug: title }));
    return { data: { contest: { duration: 5400, questions } } };
  });
  t.mock.method(globalThis, "fetch", async () => new Response("Unavailable", { status: 403 }));
}

test("blocked standings show suggestions with a date, never a guessed solve count", async t => {
  const { getUpsolving } = require("../services/upsolving");
  mockContest(t);
  const result = await getUpsolving("leetcode", "partial-history", "");
  assert.equal(result.selected, "weekly-contest-100");
  assert.equal(result.contests[1].date, "2023-11-14");
  assert.equal(result.unverified, true);
  assert.equal(result.solved, undefined);
  assert.deepEqual(result.problems.map(p => p.name), ["Q3. three", "Q4. four"]);
  const complete = await getUpsolving("leetcode", "partial-history", "weekly-contest-101");
  assert.equal(complete.solved, 4);
  assert.deepEqual(complete.problems, []);
});

test("recent accepts recover nonsequential contest solves and exclude later practice solves", async t => {
  const { getUpsolving } = require("../services/upsolving");
  mockContest(t, ["one", "three", "four", "two"].map((titleSlug, i) => ({
    titleSlug, title: titleSlug, timestamp: i === 2 ? 1700010000 : 1700000200 + i,
    statusDisplay: i === 3 ? "Wrong Answer" : "Accepted",
  })));
  const result = await getUpsolving("leetcode", "recent-history", "");
  assert.equal(result.solved, 3);
  assert.deepEqual(result.contestScore, { solved: 2, total: 4 });
  assert.deepEqual(result.problems.map(p => p.name), ["Q2. two"]);
  assert.equal(result.problems[0].attempted, true);
});
