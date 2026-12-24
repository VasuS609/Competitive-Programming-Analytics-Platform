import type { History } from "../metrics/history";
import type { LeetCodeSubmission } from "../../types";
import { safeDay } from "../../utils/dates";
import { withLCClient } from "./lcClient";
const { getLCStats } = require("./lcService");
const { countLeetcodeSubmissions } = require("./lcSubmissionsCalendar");

type Calendar = { activeYears?: number[]; submissionCalendar: string };
type Result = { data?: {
  matchedUser?: Record<string, Calendar>;
  activeDailyCodingChallengeQuestion?: { question?: { titleSlug: string } };
} };

async function calendars(handle: string, fields: string) {
  const result = await withLCClient(client => client.graphql({
    query: `query Calendar($username: String!) {
      matchedUser(username: $username) { ${fields} }
      activeDailyCodingChallengeQuestion { question { titleSlug } }
    }`,
    variables: { username: handle },
  })) as Result;
  return result.data;
}

export async function leetcodeHistory(handle: string, today: string): Promise<History> {
  const stats = await getLCStats(handle);
  const counts = countLeetcodeSubmissions(stats.submissionCalendar);

  let dailySlug: string | undefined;
  let note: string | undefined;
  try {
    const data = await calendars(handle, "userCalendar { activeYears submissionCalendar }");
    dailySlug = data?.activeDailyCodingChallengeQuestion?.question?.titleSlug;

    const current = data?.matchedUser?.userCalendar;
    
    if (!current?.activeYears) throw new Error("No annual history");
    Object.assign(counts, countLeetcodeSubmissions(current.submissionCalendar));
    
    const years = current.activeYears.filter(year =>
      Number.isInteger(year) && year >= 2009 && year < Number(today.slice(0, 4)));
    
      if (years.length) {
      const fields = years.map(year => `y${year}: userCalendar(year: ${year}) { submissionCalendar }`);
      const archive = await calendars(handle, fields.join("\n"));
      for (const year of years) {
        const calendar = archive?.matchedUser?.[`y${year}`]?.submissionCalendar;
        if (!calendar) throw new Error("Missing year");
        Object.assign(counts, countLeetcodeSubmissions(calendar));
      }
    }
  } catch {
    if (!stats.submissionCalendar && !Object.keys(counts).length) throw new Error("No calendar");
    note = "LeetCode history may be incomplete.";
  }

  const unique = new Map<string, LeetCodeSubmission>();
  for (const row of stats.recentSubmissions as LeetCodeSubmission[]) {
    if (row.statusDisplay === "Accepted" && row.titleSlug && safeDay(row.timestamp) === today) {
      unique.set(row.titleSlug, row);
    }
  }
  const solves = [...unique].map(([slug, row]) => ({
    name: row.title || slug, daily: slug === dailySlug, difficulty: row.difficulty,
  }));
  return { counts, unit: "submissions", note, solves };
}
