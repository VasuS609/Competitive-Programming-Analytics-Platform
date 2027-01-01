const test = require("node:test");
const assert = require("node:assert/strict");
const { getCFUpsolving } = require("../services/upsolving");
const http = require("../utils/httpClient");

function mockContest(t, id, problems, ratings, submissions = []) {
  const calls = [];
  t.mock.method(http, "fetchJson", async (url) => {
    const { pathname, searchParams } = new URL(url);
    calls.push(pathname);
    const ok = (result) => ({ status: "OK", result });
    if (pathname === "/api/user.status") {
      return ok([
        { contestId: id, problem: { index: "A" }, author: { participantType: "CONTESTANT" },
          verdict: "WRONG_ANSWER" },
        { contestId: id, problem: { index: "A" }, verdict: "OK" },
        ...submissions,
      ]);
    }
    if (pathname === "/api/user.rating") {
      if (!ratings) return { status: "FAILED", comment: "Unavailable" };
      return ok(ratings.map((newRating, i) => ({
        contestId: id + i, contestName: "Round", ratingUpdateTimeSeconds: 1700000000 + i,
        rank: 10, oldRating: ratings[i - 1] ?? 0, newRating,
      })));
    }
    assert.equal(pathname, "/api/contest.standings");
    assert.equal(searchParams.get("contestId"), String(id));
    return ok({
      contest: { id, name: "Round", phase: "FINISHED", startTimeSeconds: 1700000000 },
      problems: [{ index: "A", rating: 800 }, ...problems].map(p => ({ name: p.index, ...p })),
    });
  });
  return calls;
}

test("Codeforces summarizes attempts once and recommends across the entire unsolved list", async t => {
  const id = 9501;
  const problem = { index: "B", contestId: id, rating: 1300, tags: ["dp"] };
  const calls = mockContest(t, id, [
    { index: "B" }, { index: "C" }, { index: "D", rating: 1400 },
    { index: "E", rating: 900, tags: ["math"] }, { index: "F", rating: 900 },
  ], [700, 1100], [
    { problem, creationTimeSeconds: 12, verdict: "TIME_LIMIT_EXCEEDED" },
    { problem, creationTimeSeconds: 10, verdict: "WRONG_ANSWER" },
    { problem, creationTimeSeconds: 11, verdict: "TESTING" },
    { contestId: 9999, problem: { index: "B" }, creationTimeSeconds: 13, verdict: "OK" },
  ]);
  const data = await getCFUpsolving("cf-attempts");
  assert.deepEqual(calls.sort(), ["/api/contest.standings", "/api/user.rating", "/api/user.status"]);
  assert.equal(data.currentRating, 1100);
  assert.equal(data.solved, 1);
  assert.equal(data.total, 6);
  assert.deepEqual(data.problems.map(p => p.name), ["B. B", "C. C", "D. D", "E. E", "F. F"]);
  assert.deepEqual(data.problems[0], {
    name: "B. B", url: "https://codeforces.com/contest/9501/problem/B", attempted: true,
    rating: 1300, tags: ["dp"], wrongAttempts: 2, lastVerdict: "TIME_LIMIT_EXCEEDED",
  });
  assert.deepEqual(data.problems[1], {
    name: "C. C", url: "https://codeforces.com/contest/9501/problem/C", attempted: false,
    rating: null, tags: [], wrongAttempts: 0, lastVerdict: null,
  });
  assert.deepEqual(data.recommendedProblem, data.problems[3]);
  assert.deepEqual(data.recommendedProblem.tags, ["math"]);
});

for (const [id, name, ratings, rating, eligible] of [
  [9502, "includes the limit", [800, 1200], 1500, true],
  [9503, "excludes problems above the limit", [1900, 1200], 1501, false],
  [9504, "keeps unrated problems", [1200], undefined, false],
  [9505, "skips recommendations for unrated users", [], 800, false],
  [9506, "keeps problems when ratings fail", null, 800, false],
]) {
  test("Codeforces " + name, async t => {
    mockContest(t, id, [{ index: "B", rating }], ratings);
    const data = await getCFUpsolving("cf-limit-" + id);
    assert.equal(data.currentRating, ratings?.at(-1) ?? null);
    assert.equal(data.isPartial, ratings === null);
    assert.equal(data.problems.length, 1);
    assert.equal(data.problems[0].rating, rating ?? null);
    assert.deepEqual(data.recommendedProblem, eligible ? data.problems[0] : null);
  });
}
