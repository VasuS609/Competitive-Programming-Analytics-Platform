import type { CodeforcesSubmission } from "../../types";
import { buildCalendar, safeDay } from "../../utils/dates";
import { fetchSubmissions } from "./cfTotalAccepted";

export function countSubmissions(rows: CodeforcesSubmission[]) {
  const counts: Record<string, number> = {};

  for (const row of rows) {
    const day = safeDay(row.creationTimeSeconds);
    if (day) counts[day] = (counts[day] ?? 0) + 1;
  }
  
  return counts;
}


export async function getCodeforcesSubmissionCalendar(handle: string, days = 7) {
  return buildCalendar(countSubmissions(await fetchSubmissions(handle)), days);
}
