import type { PlatformId } from "../../../config/platforms";
import type { Point } from "./history";

export function firstActive(points: Point[], ids: PlatformId[]) {
  const first = points.findIndex(row => ids.some(id => (row[id] ?? 0) > 0));
  return first < 0 ? [] : points.slice(first);
}

export function observedStreak(points: Point[], ids: PlatformId[]) {
  let days = 0;
  for (let i = points.length - 1; i >= 0; i--) {
    if (ids.some(id => (points[i][id] ?? 0) > 0)) days++;
    else if (i !== points.length - 1) break;
  }
  return days;
}

export function plotRows(points: Point[], ids: PlatformId[], start: number, size: number, weekly: boolean) {
  const rows = [];
  const step = weekly ? 7 : 1;
  for (let i = start; i < start + size; i += step) {
    const days = points.slice(i, Math.min(i + step, start + size));
    const end = i + days.length;
    const totals: Point = { date: days[0].date };
    for (const day of days) {
      for (const id of ids) {
        if (day[id] != null) totals[id] = (totals[id] ?? 0) + day[id];
      }
    }
    // Sample the trailing daily average at each bucket's end, including days before the viewport.
    const window = points.slice(Math.max(0, end - 7), end);
    const counts = window.map(day => ids.reduce((sum, id) => sum + (day[id] ?? 0), 0));
    const average = counts.length === 7 ? counts.reduce((sum, n) => sum + n, 0) / 7 : null;
    rows.push({ ...totals, end: days[days.length - 1].date, average });
  }
  return rows;
}
