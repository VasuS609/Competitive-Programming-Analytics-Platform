const { getLCStats } = require("./lcService");
const { buildCalendar, safeDay } = require("../../utils/dates");
import { isRecord } from "../../types";

function countLeetcodeSubmissions(calendar: unknown): Record<string, number> {
  const parsed: unknown = typeof calendar === "string" ? JSON.parse(calendar || "{}") : calendar;
  const entries = isRecord(parsed) ? parsed : {};
  const counts: Record<string, number> = {};

  for (const [timestamp, value] of Object.entries(entries || {})) {
    const date = safeDay(Number(timestamp));
    const count = Number(value);
    
    if (date && Number.isFinite(count) && count > 0) {
      counts[date] = (counts[date] || 0) + count;
    }
  }

  for (const [date, count] of Object.entries(counts)) {
    if (count === 0) {
      delete counts[date];
    }
  }

  return counts;
}

async function getLeetcodeSubmissionCalendar(handle: string, days = 7) {
  const { submissionCalendar } = await getLCStats(handle);

  if (submissionCalendar == null) {
    throw Object.assign(new Error("LeetCode submission history is unavailable"), { status: 502 });
  }
  
  return buildCalendar(countLeetcodeSubmissions(submissionCalendar), days);
}

module.exports = { countLeetcodeSubmissions, getLeetcodeSubmissionCalendar };

