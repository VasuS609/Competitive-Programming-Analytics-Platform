import type { PlatformId } from "../../../config/platforms";
import type { RatingPoint } from "../../../contracts";

export type History = {
  counts: Record<string, number>;
  unit: "submissions" | "pushes" | "contributions";
  from?: string;
  note?: string;
  solves?: { name: string; rating?: number; difficulty?: string | null; daily?: boolean }[];
};
export type Series = Partial<Record<PlatformId, History>>;
export type Ratings = Partial<Record<PlatformId, RatingPoint[]>>;
export type Point = { date: string } & Partial<Record<PlatformId, number>>;
export const dayMs = 86400000;

function dates(from: string, to: string) {
  const days: string[] = [];
  for (let time = Date.parse(from); time <= Date.parse(to); time += dayMs) {
    days.push(new Date(time).toISOString().slice(0, 10));
  }
  return days;
}

export function activityPoints(history: Series, today: string) {
  const sources = Object.entries(history) as [PlatformId, History][];
  const starts = sources.map(([, source]) => source.from || Object.keys(source.counts).sort()[0] || today);
  // A truncated provider page can still include observations before full coverage starts.
  const start = sources.map(([, source], i) =>
    [starts[i], ...Object.keys(source.counts)].sort()[0],
  ).sort()[0];
  if (!start) return [];
  return dates(start, today).map(date => {
    const point: Point = { date };
    sources.forEach(([id, source], i) => {
      if (date >= starts[i] || date in source.counts) point[id] = source.counts[date] ?? 0;
    });
    return point;
  });
}

export function ratingPoints(ratings: Ratings) {
  const events = new Map<string, Point>();
  for (const [id, rows] of Object.entries(ratings)) {
    for (const { date, rating } of rows) {
      if (!date || !Number.isFinite(rating)) continue;
      events.set(date, { ...events.get(date), date, [id]: Math.round(rating) });
    }
  }
  return [...events.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function zoom(length: number, start: number, size: number, factor: number, anchor: number) {
  const next = Math.max(1, Math.min(length, Math.round(size * factor)));
  const left = Math.round(start + (size - next) * anchor);
  return { start: Math.max(0, Math.min(length - next, left)), size: next };
}
