const test = require("node:test");
const assert = require("node:assert/strict");
const { codeforcesJourney, leetcodeJourney, githubJourney } = require("../services/journey");

const base = Date.parse("2022-01-01T00:00:00Z") / 1000;
test("Codeforces dates the first attempt and distinct-solve milestones from submission history", () => {
  const solves = Array.from({ length: 5 }, (_, i) => ({
    creationTimeSeconds: base + 86400 * (i + 1),
    problem: { name: "Problem " + i },
  })).reverse();
  const first = { creationTimeSeconds: base, problem: { name: "Warmup" } };
  const events = codeforcesJourney(
    [...solves, first],
    new Map(solves.map((s) => [s.problem.name, s])),
  );
  assert.deepEqual(
    events.map((e) => [e.id, e.date]),
    [
      ["submission", "2022-01-01"],
      ["solve-1", "2022-01-02"],
      ["solve-5", "2022-01-06"],
    ],
  );
  assert.match(events[2].detail, /Problem 4/);
  const same = codeforcesJourney([solves[0]], new Map([["one", solves[0]]]));
  assert.deepEqual(
    same.map((e) => e.id),
    ["solve-1"],
  );
});

test("LeetCode unites practice dates, handles partial calendars and dates contest achievements", () => {
  const contests = [
    { date: "2021-12-01", rating: 1420 },
    { date: "2022-01-08", rating: 1600 },
  ];
  const recent = [{ timestamp: base }, { timestamp: base + 3600 }];
  const calendar = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [base + i * 86400, 1]));
  assert.deepEqual(
    leetcodeJourney(recent, JSON.stringify(calendar), contests).map((e) => [e.id, e.date]),
    [
      ["day-1", "2022-01-01"],
      ["day-5", "2022-01-05"],
      ["contest", "2021-12-01"],
      ["peak", "2022-01-08"],
    ],
  );
  assert.equal(leetcodeJourney(recent, "invalid", []).length, 1);
  assert.deepEqual(leetcodeJourney([], null, []), []);
});

test("GitHub finds the oldest visible repository outside the recent page and skips uncertain ordinals", () => {
  const profile = { created_at: "2010-02-01T00:00:00Z" };
  const repo = (year) => ({
    id: year,
    full_name: "dev/project-" + year,
    created_at: year + "-03-01T00:00:00Z",
  });
  const repos = [2024, 2023, 2022, 2021, 2020].map(repo);
  const partial = githubJourney(profile, repos, false, repo(2011));
  assert.equal(partial[1].date, "2011-03-01");
  assert.equal(
    partial.some((e) => e.title.includes("5 public")),
    false,
  );
  assert.ok(githubJourney(profile, repos, true).some((e) => e.title === "5 public repositories"));
  assert.ok(!githubJourney(profile, repos, false, null).some((e) => e.id === "repo-first"));
  assert.deepEqual(githubJourney({}, [], true), []);
});
