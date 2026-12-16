const { safeDay, toUTCDateString } = require("../utils/dates");
import type { CodeforcesSubmission, LeetCodeSubmission } from "../types";

type JourneyEvent = { id: string; date: string | null; title: string; detail: string };
type Contest = { date: string; rating: number };
type GithubProfile = { created_at?: string | null };
type GithubRepository = {
  id: number;
  name: string;
  full_name?: string;
  created_at?: string | null;
};

function milestone(id: string, date: string | null, title: string, detail: string): JourneyEvent {
  return { id, date, title, detail };
}

// Keep the early landmarks close together, then add a marker at every hundred.
function landmark(n: number): boolean {
  return [1, 5, 10, 25, 50].includes(n) || (n > 0 && n % 100 === 0);
}

function codeforcesJourney(
  submissions: CodeforcesSubmission[],
  getFirstSolves: Map<string, CodeforcesSubmission>,
): JourneyEvent[] {
  const events: JourneyEvent[] = [];
  let earliest: CodeforcesSubmission | null = null;
  for (const row of submissions) {
    if (
      safeDay(row.creationTimeSeconds) &&
      (!earliest || Number(row.creationTimeSeconds) < Number(earliest.creationTimeSeconds))
    )
      earliest = row;
  }
  const solves = [...getFirstSolves.values()]
    .filter(
      (
        row,
      ): row is CodeforcesSubmission & { problem: NonNullable<CodeforcesSubmission["problem"]> } =>
        Boolean(row.problem && safeDay(row.creationTimeSeconds)),
    )
    .sort(
      (a, b) =>
        Number(a.creationTimeSeconds) - Number(b.creationTimeSeconds) || (a.id ?? 0) - (b.id ?? 0),
    );
  if (earliest && earliest !== solves[0]) {
    events.push(
      milestone(
        "submission",
        safeDay(earliest.creationTimeSeconds),
        "First submission",
        earliest.problem?.name
          ? `You sent in a solution to “${earliest.problem.name}”. This is the earliest attempt in your Codeforces history.`
          : "This is the earliest attempt in your Codeforces history. Every accepted solution starts with someone hitting Submit.",
      ),
    );
  }
  solves.forEach((row, i) => {
    const n = i + 1;
    if (!landmark(n)) return;
    const problem = row.problem.name ? `“${row.problem.name}”` : "this problem";
    const detail =
      n === 1
        ? `Codeforces accepted your solution to ${problem}. Two letters, one very satisfying verdict: OK.`
        : `Solving ${problem} brought your total to ${n} distinct Codeforces problems. Each problem counts once, however many attempts it took.`;
    events.push(
      milestone(
        "solve-" + n,
        safeDay(row.creationTimeSeconds),
        n === 1 ? "First accepted solution" : n + " problems solved",
        detail,
      ),
    );
  });
  return events;
}

function leetcodeJourney(
  recent: LeetCodeSubmission[] | null | undefined,
  calendar: unknown,
  contests: Contest[],
  historicalDates: string[] = [],
): JourneyEvent[] {
  // lcSubmissionsCalendar also uses the stats service. Load its parser after initialization.
  const { countLeetcodeSubmissions } = require("./leetcode/lcSubmissionsCalendar");
  let counts: Record<string, number> = {};
  try {
    counts = countLeetcodeSubmissions(calendar);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  const dates = new Set([...Object.keys(counts), ...historicalDates]);
  for (const submission of recent || []) {
    const date = safeDay(submission.timestamp);
    if (date) dates.add(date);
  }
  const events = [];
  [...dates].sort().forEach((date, i) => {
    const n = i + 1;
    if (landmark(n))
      events.push(
        milestone(
          "day-" + n,
          date,
          n === 1 ? "Earliest practice on record" : n + " days of practice",
          n === 1
            ? "This is the earliest day with a submission in the LeetCode history we can see. Your practice may go back even further."
            : `By this date, your available LeetCode history shows practice on ${n} different days. Coming back counts, even when there's a gap between sessions.`,
        ),
      );
  });
  if (contests.length) {
    events.push(
      milestone(
        "contest",
        contests[0].date,
        "First rated contest on record",
        `You finished the earliest contest in your LeetCode rating history with a rating of ${Math.round(contests[0].rating)}. This is where your rating chart begins.`,
      ),
    );
    const peak = contests.reduce((best, row) => (row.rating > best.rating ? row : best));
    if (peak !== contests[0])
      events.push(
        milestone(
          "peak",
          peak.date,
          "Personal rating high",
          `After this contest, your LeetCode rating reached ${Math.round(peak.rating)}. That’s the highest rating in the contest history on this profile.`,
        ),
      );
  }
  return events;
}

function githubJourney(
  profile: GithubProfile,
  repos: GithubRepository[],
  complete: boolean,
  oldest?: GithubRepository | null,
): JourneyEvent[] {
  const events: JourneyEvent[] = [];
  const joined = toUTCDateString(profile.created_at);
  if (joined)
    events.push(
      milestone(
        "joined",
        joined,
        "Joined GitHub",
        "This is the day you opened your GitHub account. Your projects had a place to live, even the ones called test.",
      ),
    );
  const ordered = repos
    .filter((r): r is GithubRepository & { created_at: string } =>
      Boolean(r.created_at && toUTCDateString(r.created_at)),
    )
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id);
  const first = complete ? ordered[0] : oldest;
  const firstDate = toUTCDateString(first?.created_at);
  if (firstDate)
    events.push(
      milestone(
        "repo-first",
        firstDate,
        "Oldest public repository",
        `Of the repositories public on your profile today, “${first?.full_name || first?.name}” goes back the furthest. It was created on this date.`,
      ),
    );
  const years = new Set(firstDate ? [firstDate.slice(0, 4)] : []);
  ordered.forEach((repo, i) => {
    if (repo.id === first?.id) return;
    const date = toUTCDateString(repo.created_at);
    const year = date.slice(0, 4);
    const n = i + 1;
    const numbered = complete && ordered.length === repos.length && landmark(n);
    if (numbered || !years.has(year)) {
      events.push(
        milestone(
          "repo-" + repo.id,
          date,
          numbered ? n + " public repositories" : "A new project in " + year,
          numbered
            ? `Line up your current public repositories by creation date and “${repo.full_name || repo.name}” comes in at number ${n}.`
            : `“${repo.full_name || repo.name}” was created in ${year}. It's one of the projects from that year still visible on your public profile.`,
        ),
      );
    }
    years.add(year);
  });
  return events;
}

module.exports = { codeforcesJourney, leetcodeJourney, githubJourney };
