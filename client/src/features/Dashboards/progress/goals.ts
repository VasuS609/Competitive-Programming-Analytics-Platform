import type { Handles } from "../../../contracts";
import type { Series } from "./history";

export type Goal = {
  id: string;
  title: string;
  target: number;
  done: number;
  track?: "daily" | "rating";
  rating?: number;
};

export function completed(goal: Goal, activity: Series) {
  let recorded = 0;
  if (goal.track === "rating") {
    recorded = activity.codeforces?.solves?.filter(solve => solve.rating === goal.rating).length ?? 0;
  } else if (goal.track === "daily") {
    recorded = activity.leetcode?.solves?.some(solve => solve.daily) ? 1 : 0;
  }
  return Math.min(goal.target, Math.max(goal.done, recorded));
}

export function planKey(day: string, handles: Handles) {
  const profile = [handles.codeforces, handles.leetcode, handles.github]
    .map(handle => handle.trim().toLowerCase());
  return `practice:plan:${day}:${profile.join(":")}`;
}

export function loadGoals(key: string, legacyKey?: string): Goal[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? (legacyKey && localStorage.getItem(legacyKey)) ?? "[]");
    return Array.isArray(saved) ? saved.filter(g => g && typeof g.title === "string" &&
      typeof g.id === "string" && Number.isInteger(g.target) && g.target > 0 &&
      Number.isInteger(g.done) && g.done >= 0) : [];
  } catch {
    return [];
  }
}
