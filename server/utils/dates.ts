export function getLastNDates(n: number): string[] {
  if (!Number.isInteger(n) || n <= 0) return [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const dates: string[] = [];
  for (let offset = n - 1; offset >= 0; offset--) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - offset);
    dates.push(date.toISOString().slice(0, 10));
  }
  return dates;
}

export function buildCalendar(counts: Record<string, number>, days = 7) {
  return getLastNDates(days).map(date => ({ date, count: counts[date] ?? 0 }));
}

export function toUTCDateString(value: unknown): string | null { 
  if (!(value instanceof Date) && typeof value !== "string" && typeof value !== "number") {
    return null;
  }
  // Reject impossible calendar days before Date silently rolls them into the next month.
  if (typeof value === "string") {
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T)/.exec(value);

    if (match) {
      const [,year, month, day] = match.map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));

      if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
      if (!value.includes("T")) return date.toISOString().slice(0, 10);

    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export const MIN_TS = 1230768000;

export function safeDate(seconds: number | string | null | undefined): string | null {
  const timestamp = Number(seconds);
  if (!Number.isFinite(timestamp) || timestamp < MIN_TS || timestamp > Date.now() / 1000 + 86400) {
    return null;
  }
  return new Date(timestamp * 1000).toISOString();
}

export function safeDay(seconds: number | string | null | undefined): string | null {
  return safeDate(seconds)?.slice(0, 10) ?? null;
}
