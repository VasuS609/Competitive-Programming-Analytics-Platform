export type HeatmapDay = {
  date: string;
  total: number;
  platforms: Record<string, number>;
  partial?: boolean;
};
export type HeatmapResponse = {
  daily: HeatmapDay[];
  totals: { cp: number; dsa: number; dev: number; total: number };
  activeDays: number;
  streak: { current: number; longest: number };
  errors: Record<string, string>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isHeatmapResponse(value: unknown): value is HeatmapResponse {
  if (!isRecord(value)) return false;
  const { daily, totals, activeDays, streak, errors } = value;
  return (
    isRecord(totals) &&
    ["cp", "dsa", "dev", "total"].every((key) => Number.isFinite(totals[key])) &&
    Number.isFinite(activeDays) &&
    isRecord(streak) &&
    Number.isFinite(streak.current) &&
    Number.isFinite(streak.longest) &&
    isRecord(errors) &&
    Object.values(errors).every((error) => typeof error === "string") &&
    Array.isArray(daily) &&
    daily.every(
      (day) =>
        isRecord(day) &&
        typeof day.date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(day.date) &&
        Number.isFinite(day.total) &&
        (day.partial === undefined || typeof day.partial === "boolean") &&
        isRecord(day.platforms) &&
        Object.values(day.platforms).every(Number.isFinite),
    )
  );
}
