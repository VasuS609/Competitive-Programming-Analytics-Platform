const test = require("node:test");
const assert = require("node:assert/strict");
const lcService = require("../services/leetcode/lcService");
const lcContestQuestions = require("../services/leetcode/lcContestQuestions");
const { leetcode } = require("../services/upsolving/upsolvingLC");

test("LeetCode upsolving reuses contest data and separates practice solves", async (t) => {
  const startTime = 1700000000;
  t.mock.method(lcService, "fetchContestInfo", async () => ({
    userContestRankingHistory: [{
      attended: true,
      ranking: 42,
      contest: { title: "Weekly Contest 100", startTime },
    }],
  }));
  t.mock.method(lcService, "getLCStats", async () => ({
    recentSubmissions: [
      { titleSlug: "solved-during", timestamp: startTime + 1200, statusDisplay: "Accepted" },
      { titleSlug: "solved-after", timestamp: startTime + 7000, statusDisplay: "Accepted" },
    ],
  }));
  t.mock.method(lcContestQuestions, "contestQuestions", async (slug, handle, rank) => {
    assert.equal(slug, "weekly-contest-100");
    assert.equal(handle, "fixture");
    assert.equal(rank, 42);
    return {
      duration: 5400,
      questions: [
        { title: "During", titleSlug: "solved-during", accepted: true },
        { title: "After", titleSlug: "solved-after", accepted: false },
        { title: "Unsolved", titleSlug: "unsolved", accepted: false },
      ],
    };
  });

  const result = await leetcode("fixture");
  assert.equal(result.selected, "weekly-contest-100");
  assert.equal(result.solved, 2);
  assert.deepEqual(result.problems.map((problem) => problem.name), ["Q3. Unsolved"]);
  assert.deepEqual(result.contestScore, undefined);
  assert.equal(result.isPartial, false);
});
