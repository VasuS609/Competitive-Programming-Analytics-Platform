import { isRecord } from "../../types";

export function solvedCounts(stats: unknown) {
  const counts = new Map<string, number>();
  const rows = isRecord(stats) ? stats.acSubmissionNum : null;

  if (Array.isArray(rows)) {
    
    for (const row of rows) {
      if (!isRecord(row) || typeof row.difficulty !== "string") continue;
      const raw = row.count;
      const count = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
      if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0) {
        counts.set(row.difficulty.toLowerCase(), count);
      }
    }
  }

  const easySolved = counts.get("easy") ?? null;
  const mediumSolved = counts.get("medium") ?? null;
  const hardSolved = counts.get("hard") ?? null;
  const sum = easySolved !== null && mediumSolved !== null && hardSolved !== null
    ? easySolved + mediumSolved + hardSolved
    : null;

  return { totalSolved: counts.get("all") ?? sum, easySolved, mediumSolved, hardSolved };
}
