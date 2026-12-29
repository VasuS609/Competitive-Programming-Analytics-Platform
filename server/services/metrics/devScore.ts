const { toUTCDateString } = require("../../utils/dates");
const { dev } = require("./config");
const { calendarDays, monday, weekly } = require("./weekly");
import type { MetricCoverage } from "../../types";

type ContributionType = "commit" | "openedPR" | "review" | "issue";
type Contribution = { date: string; type: ContributionType; count?: number; repository?: string };

const scopeNote =
  "Merged PRs are excluded: the collection indexes PR openings. Daily commit counts do not identify merge commits. Review contributions represent the latest submitted review per PR.";

// Input is one dated contribution (or a daily commit count per repository).
// An events fallback supplies only UTC days with observed public activity.
function devScore(
  contributions: Contribution[] | null,
  sourceCoverage: MetricCoverage,
  eventDays: string[] = [],
) {
  const available = Array.isArray(contributions);
  const pointsCoverage = { ...sourceCoverage, complete: available && sourceCoverage.complete };
  const days = calendarDays(pointsCoverage);
  const repositories = new Map<string, Set<string>>();
  const unknownRepositories = new Set<string>();

  for (const day of days.values()) {
    if (pointsCoverage.complete)
      Object.assign(day, { commit: 0, openedPR: 0, review: 0, issue: 0 });
  }

  if (available) {
    
    for (const { date, type, count = 1, repository } of contributions) {
      const validDate = toUTCDateString(date);
      if (!validDate) continue;
      const day = days.get(validDate);
      if (!day || !["commit", "openedPR", "review", "issue"].includes(type)) continue;
      if (!Number.isSafeInteger(count) || count <= 0) continue;
      day.activeDay = true;
      const currentCount = day[type];
      const oldCount = typeof currentCount === "number" ? currentCount : 0;
      const newCount = oldCount + count;
      if (!Number.isSafeInteger(newCount)) continue;
      day[type] = newCount;
      const credited =
        type === "commit"
          ? Math.min(newCount, dev.commitCap) - Math.min(oldCount, dev.commitCap)
          : count;
      day.points = (typeof day.points === "number" ? day.points : 0) + credited * dev[type];
      const week = monday(day.date);
      if (repository) {
        if (!repositories.has(week)) repositories.set(week, new Set());
        repositories.get(week)?.add(repository);
      } else {
        unknownRepositories.add(week);
      }
    }
  } else {
    for (const date of eventDays) {
      const validDate = toUTCDateString(date);
      if (!validDate) continue;
      const day = days.get(validDate);
      if (day) day.activeDay = true;
    }
  }

  const daily = [...days.values()];
  const weeks = weekly(daily, pointsCoverage);
  for (const week of weeks) {
    const known = pointsCoverage.complete && !unknownRepositories.has(week.week);
    week.repositories = known ? (repositories.get(week.week)?.size ?? 0) : null;
  }
  const reason = available
    ? [sourceCoverage.reason, scopeNote].filter(Boolean).join(" ")
    : sourceCoverage.reason ||
      "No GitHub token configured / public push activity is limited to 30 days and 300 events";
  return {
    daily,
    weekly: weeks,
    coverage: {
      ...sourceCoverage,
      complete: available ? pointsCoverage.complete : false,
      reason,
    },
  };
}

module.exports = { devScore };
