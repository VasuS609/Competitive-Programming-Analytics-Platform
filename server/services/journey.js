const { safeDay, toUTCDateString } = require("../utils/dates");

function milestone(id, date, title, detail) {
  return { id, date, title, detail };
}

// Keep the early landmarks close together, then add a marker at every hundred.
function landmark(n) {
  return [1, 5, 10, 25, 50].includes(n) || (n > 0 && n % 100 === 0);
}

function codeforcesJourney(submissions, firstSolves) {
  const events = [];
  let earliest = null;
  for (const row of submissions) {
    if (safeDay(row.creationTimeSeconds) &&
        (!earliest || Number(row.creationTimeSeconds) < Number(earliest.creationTimeSeconds))) earliest = row;
  }
  const solves = [...firstSolves.values()].filter(row => safeDay(row.creationTimeSeconds))
    .sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds || a.id - b.id);
  if (earliest && earliest !== solves[0]) {
    events.push(milestone("submission", safeDay(earliest.creationTimeSeconds), "First submission",
      earliest.problem?.name || "Your earliest recorded Codeforces attempt."));
  }
  solves.forEach((row, i) => {
    const n = i + 1;
    if (landmark(n)) events.push(milestone("solve-" + n, safeDay(row.creationTimeSeconds),
      n === 1 ? "First accepted solution" : n + " problems solved",
      "Accepted on " + (row.problem.name || "Codeforces") + "."));
  });
  return events;
}

function leetcodeJourney(recent, calendar, contests) {
  // lcSubmissionsCalendar also uses the stats service. Load its parser after initialization.
  const { countLeetcodeSubmissions } = require("./leetcode/lcSubmissionsCalendar");
  let counts = {};
  try { counts = countLeetcodeSubmissions(calendar); } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  const dates = new Set(Object.keys(counts));
  for (const submission of recent || []) {
    const date = safeDay(submission.timestamp);
    if (date) dates.add(date);
  }
  const events = [];
  [...dates].sort().forEach((date, i) => {
    const n = i + 1;
    if (landmark(n)) events.push(milestone("day-" + n, date,
      n === 1 ? "First visible practice day" : n + " practice days seen",
      n === 1 ? "The earliest submission day in the available LeetCode history." :
        "You practiced on " + n + " distinct dates in the available LeetCode history."));
  });
  if (contests.length) {
    events.push(milestone("contest", contests[0].date, "First recorded rated contest",
      "You finished with a LeetCode rating of " + Math.round(contests[0].rating) + "."));
    const peak = contests.reduce((best, row) => row.rating > best.rating ? row : best);
    if (peak !== contests[0]) events.push(milestone("peak", peak.date, "Personal rating high",
      "Your highest recorded LeetCode rating: " + Math.round(peak.rating) + "."));
  }
  return events;
}

function githubJourney(profile, repos, complete, oldest) {
  const events = [];
  const joined = toUTCDateString(profile.created_at);
  if (joined) events.push(milestone("joined", joined, "Joined GitHub", "Your GitHub account was created."));
  const ordered = repos.filter(r => toUTCDateString(r.created_at))
    .slice().sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id);
  const first = complete ? ordered[0] : oldest;
  const firstDate = toUTCDateString(first?.created_at);
  if (firstDate) events.push(milestone("repo-first", firstDate, "Oldest public repository",
    (first.full_name || first.name) + " is the earliest-created repository currently public on your profile."));
  const years = new Set(firstDate ? [firstDate.slice(0, 4)] : []);
  ordered.forEach((repo, i) => {
    if (repo.id === first?.id) return;
    const date = toUTCDateString(repo.created_at);
    const year = date.slice(0, 4);
    const n = i + 1;
    const numbered = complete && ordered.length === repos.length && landmark(n);
    if (numbered || !years.has(year)) {
      events.push(milestone("repo-" + repo.id, date,
        numbered ? n + " public repositories" : "A new project in " + year,
        (repo.full_name || repo.name) + " was created on this day."));
    }
    years.add(year);
  });
  return events;
}

module.exports = { codeforcesJourney, leetcodeJourney, githubJourney };
