const test = require("node:test");
const assert = require("node:assert/strict");
const { buildCalendar, safeDay, toUTCDateString } = require("../utils/dates");
const { fetchJson } = require("../utils/httpClient");
const { toSubmission, problemKey } = require("../services/codeforces/cfProblem");
const { getHistory } = require("../services/metrics/history");
const { getCodeforcesActivity } = require("../services/activityService");
const { getCodeforcesSubmissionCalendar } = require("../services/codeforces/cfSubmissionsCalendar");
const { fetchRatingHistory } = require("../services/codeforces/cfRating");

test("calendar rejects impossible dates and keeps UTC day boundaries", () => {
  assert.equal(toUTCDateString("2026-02-29"), null);
  assert.equal(toUTCDateString("2024-02-29"), "2024-02-29");
  assert.equal(toUTCDateString("2026-03-01T01:00:00+05:30"), "2026-02-28");
  assert.equal(buildCalendar({}).length, 7);
  assert.deepEqual(buildCalendar({}, 0), []);
});

test("HTTP calls parse optional validation, preserve status and respect cancellation", async (t) => {
  const url = "https://fixture.test/";
  t.mock.method(globalThis, "fetch", async (_, options) => {
    options.signal.throwIfAborted();
    return options.method === "POST"
      ? new Response("Missing", { status: 404 })
      : Response.json({ result: 42 });
  });
  assert.deepEqual(await fetchJson(url), { result: 42 });
  await assert.rejects(fetchJson(url, { validate: () => false }), { status: 502 });
  await assert.rejects(fetchJson(url, { method: "POST" }), { status: 404 });
  await assert.rejects(fetchJson(url, { signal: AbortSignal.abort() }), { name: "AbortError" });
});

test("submission mapping uses the parent contest, rating and UTC time", () => {
  const row = { contestId: 100123, creationTimeSeconds: 1700000000,
    problem: { index: "B", name: "Example", rating: 1500 } };
  const result = toSubmission(row);
  assert.equal(problemKey(row), "100123-B");
  assert.equal(result.problemUrl, "https://codeforces.com/gym/100123/problem/B");
  assert.equal(result.rating, 1500);
  assert.equal(result.date, "2023-11-14");
  assert.equal(result.time, "2023-11-14T22:13:20.000Z");
});

test("all attempts appear in history and calendars while only distinct solves earn credit", async (t) => {
  const timestamp = Math.floor(Date.now() / 1000);
  const verdicts = ["OK", "OK", "COMPILATION_ERROR", "WRONG_ANSWER", "TESTING"];
  t.mock.method(globalThis, "fetch", async () => Response.json({
    status: "OK",
    result: verdicts.map((verdict, id) => ({
      id, verdict, creationTimeSeconds: timestamp, contestId: 42, problem: { index: "A" },
    })),
  }));
  const handle = "attempt-fixture";
  const { totals } = await getCodeforcesActivity(handle, 1);
  const history = await getHistory("codeforces", handle, false);
  const calendar = await getCodeforcesSubmissionCalendar(handle, 1);
  assert.equal(totals.submissions, 5);
  assert.equal(totals.acceptedProblems, 1);
  assert.equal(totals.acceptedSubmissions, 2);
  assert.equal(totals.nonAcceptedSubmissions, 1);
  assert.equal(history.counts[safeDay(timestamp)], 5);
  assert.equal(history.solves.length, 1);
  assert.equal(calendar[0].count, 5);
});

test("rating history rejects malformed contest records", async (t) => {
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url, "https://codeforces.com/api/user.rating?handle=rating-fixture");
    return Response.json({ status: "OK", result: [{ newRating: "bad" }] });
  });
  await assert.rejects(fetchRatingHistory("rating-fixture"), { status: 502 });
});
