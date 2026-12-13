const test = require("node:test");
const assert = require("node:assert/strict");
const { Credential, LeetCode } = require("leetcode-query");
const { getCFStats } = require("../services/codeforces/cfService");
const { getCodeforcesActivity } = require("../services/activityService");
const { solvedCounts } = require("../services/leetcode/lcCounts");
const { getLCStats } = require("../services/leetcode/lcService");
const { syncPlatform } = require("../services/platformSyncService");
const { normalizeStats } = require("../utils/helpers");

test("Codeforces counts distinct solves across pages and drops rejudged solves", async (t) => {
  const handle = "paged-cf";
  const now = Math.floor(Date.now() / 1000);
  const rows = Array.from({ length: 1000 }, (_, i) => ({
    id: i + 1,
    verdict: "OK",
    creationTimeSeconds: now - i,
    contestId: 42,
    problem: { index: "A" },
  }));
  const other = {
    id: 1001,
    verdict: "OK",
    creationTimeSeconds: now,
    problem: { problemsetName: "special", index: "A" },
  };
  const pages = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("user.info")) return Response.json({ status: "OK", result: [{ handle }] });
    const from = Number(new URL(url).searchParams.get("from"));
    pages.push(from);
    assert.ok(from === 1 || from === 1001);
    return Response.json({ status: "OK", result: from === 1 ? rows : [rows[999], other] });
  });

  const stats = await getCFStats(handle);
  assert.equal(stats.problemSolved, 2);
  assert.equal(stats.problems.length, 2);
  assert.equal(stats.problems.find((p) => p.id === "42-A").solvedAt,
    new Date((now - 999) * 1000).toISOString());
  const { totals } = await getCodeforcesActivity(handle);
  assert.equal(totals.acceptedSubmissions, 1001);
  assert.equal(totals.acceptedProblems, 2);

  other.verdict = "WRONG_ANSWER";
  const sync = await syncPlatform(handle, "codeforces");
  assert.deepEqual(pages, [1, 1001, 1, 1001]);
  assert.equal(sync.totalSolved, 1);
  assert.deepEqual(sync.problems.map((p) => p.id), ["42-A"]);
});

test("LeetCode distinguishes missing totals, valid zero and complete difficulty counts", () => {
  const counts = (levels) => solvedCounts({
    acSubmissionNum: Object.entries(levels).map(([difficulty, count]) => ({ difficulty, count })),
  });
  assert.equal(counts({ Easy: 5 }).totalSolved, null);
  assert.equal(counts({ All: 0 }).totalSolved, 0);
  assert.equal(counts({ Easy: "10", Medium: "20", Hard: 3 }).totalSolved, 33);
  const stats = normalizeStats("leetcode", counts({ All: "invalid" }), "missing");
  assert.equal(stats.problemSolved, null);
});

test("LeetCode sync keeps lifetime counts separate from recent accepted submissions", async (t) => {
  const handle = "lc-counts";
  const submission = {
    titleSlug: "sample", title: "Sample", statusDisplay: "Accepted", timestamp: 1700000000,
  };
  const older = { titleSlug: "older", title: "Older", timestamp: 1699999999 };
  t.mock.method(Credential.prototype, "init", async () => {});
  t.mock.method(LeetCode.prototype, "user", async () => ({
    matchedUser: {
      submissionCalendar: "{}",
      submitStats: { acSubmissionNum: [{ difficulty: "All", count: 12 }] },
    },
    recentSubmissionList: [submission],
  }));
  t.mock.method(LeetCode.prototype, "user_contest_info", async () => ({}));
  t.mock.method(LeetCode.prototype, "graphql", async ({ query }) => {
    if (query.includes("question(")) return { data: { problem0: { difficulty: "Easy" } } };
    return { data: {
      matchedUser: { submitStatsGlobal: {
        acSubmissionNum: [{ difficulty: "All", count: 123, submissions: 987 }],
      } },
      recentAcSubmissionList: [submission, submission, older],
    } };
  });
  const sync = await syncPlatform(handle, "leetcode");
  assert.equal(sync.syncedCount, 2);
  assert.equal(sync.totalSolved, 123);
  const stats = normalizeStats("leetcode", await getLCStats(handle), handle);
  assert.equal(stats.problemSolved, 123);
  assert.deepEqual(stats.recentSubmissions.map((row) => row.titleSlug), ["sample", "older"]);
  assert.equal(stats.recentSubmissions[1].statusDisplay, "Accepted");
  assert.equal(stats.problems.length, 2);
});
