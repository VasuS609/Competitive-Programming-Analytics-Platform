const test = require("node:test");
const assert = require("node:assert/strict");
const { Credential, LeetCode } = require("leetcode-query");
const { canRefreshProvider } = require("../utils/providerAccess");
const { fetchJson } = require("../utils/httpClient");
const { fetchSubmissions } = require("../services/codeforces/cfTotalAccepted");
const { getLCStats } = require("../services/leetcode/lcService");

test("LeetCode retries a failed initialization and renews a rejected session once", async (t) => {
  let sessions = 0;
  t.mock.method(Credential.prototype, "init", async () => {
    if (++sessions === 1) throw new Error("Bootstrap unavailable");
  });
  let profileCalls = 0;
  t.mock.method(LeetCode.prototype, "user", async () => {
    if (++profileCalls === 1) {
      throw Object.assign(new Error("Session expired"), { code: "LEETCODE_SESSION" });
    }
    return { matchedUser: { submissionCalendar: "{}" }, recentSubmissionList: [] };
  });
  t.mock.method(LeetCode.prototype, "user_contest_info", async () => null);
  t.mock.method(LeetCode.prototype, "graphql", async () => ({
    data: { recentAcSubmissionList: [] },
  }));
  await assert.rejects(getLCStats("session-fixture"), /Bootstrap unavailable/);
  assert.equal((await getLCStats("session-fixture")).handle, "session-fixture");
  assert.equal(sessions, 3);
  assert.equal(profileCalls, 2);
});

test("a throttled provider shares the retry time across requests", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls += 1;
    return Response.json({}, { status: 429, headers: { "Retry-After": "30" } });
  });
  await assert.rejects(fetchJson("https://throttle.example.test/first"), {
    status: 429,
    retryAfter: 30,
  });
  await assert.rejects(fetchJson("https://throttle.example.test/second"), { status: 429 });
  assert.equal(calls, 1);
});

test("production provider access requires the configured operator credential", (t) => {
  const env = { ...process.env, NODE_ENV: "production", PROVIDER_ACCESS_TOKEN: "fixture-only" };
  const prior = process.env;
  process.env = env;
  t.after(() => {
    process.env = prior;
  });
  const request = (authorization) => ({
    socket: { remoteAddress: "127.0.0.1" },
    get: (header) => (header === "authorization" ? authorization : undefined),
  });
  assert.equal(canRefreshProvider(request()), false);
  assert.equal(canRefreshProvider(request("Bearer incorrect")), false);
  assert.equal(canRefreshProvider(request("Bearer fixture-only")), true);
});

test("Codeforces refresh replaces stale history and keeps one submission per ID", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      status: "OK",
      result:
        ++calls === 1
          ? [{ id: 2, verdict: "TESTING" }, { id: 1 }]
          : [{ id: 3 }, { id: 2, verdict: "OK" }, { id: 2, verdict: "OK" }],
    }),
  );
  await fetchSubmissions("merge-fixture");
  const rows = await fetchSubmissions("merge-fixture", { forceRefresh: true });
  assert.deepEqual(
    rows.map(({ id }) => id),
    [3, 2],
  );
  assert.equal(rows[1].verdict, "OK");
});
