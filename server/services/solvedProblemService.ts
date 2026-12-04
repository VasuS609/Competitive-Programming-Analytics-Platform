const { handleKey } = require("../utils/helpers");
import { isRecord } from "../types";

type SolvedProblem = {
  platform: string;
  handle: string;
  id: string;
  name: string;
  url: string | null;
  difficulty: string | null;
  rating: number | null;
  tags: string[];
  firstSeenAt: string;
  solvedAt: string | null;
};

const store = new Map<string, Map<string, SolvedProblem>>();

function findSavedProblems(
  platform: string,
  handle: string,
): Map<string, SolvedProblem> | undefined {
  const storeKey = `${platform}:${handleKey(handle)}`;

  return store.get(storeKey);
}

function toRating(value: unknown): number | null {
  if (value == null || value == "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function getSolvedProblems(platform: string, handle: string): SolvedProblem[] {
  return [...(findSavedProblems(platform, handle)?.values() || [])]
    .map((problem) => ({ ...problem, tags: [...problem.tags] }))
    .sort(
      (a, b) => (b.solvedAt ?? "").localeCompare(a.solvedAt ?? "") || a.name.localeCompare(b.name),
    );
}

function syncSolvedProblems(platform: string, handle: string, problems: unknown): void {
  const rows: unknown[] = Array.isArray(problems) ? problems : [];
  const now = new Date().toISOString();
  const key = `${platform}:${handleKey(handle)}`;
  const saved = findSavedProblems(platform, handle) || new Map<string, SolvedProblem>();
  store.delete(key);
  store.set(key, saved);
  if (store.size > 200) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }

  for (const problem of rows) {
    if (!isRecord(problem) || !problem.id || !problem.name) continue;

    const id = String(problem.id);
    const old = saved.get(id);

    saved.set(id, {
      platform,
      handle: handleKey(handle),
      id,
      name: String(problem.name),
      url: typeof problem.url === "string" ? problem.url : null,
      difficulty:
        typeof problem.difficulty === "string" ? problem.difficulty : old?.difficulty || null,
      rating: toRating(problem.rating),
      tags: Array.isArray(problem.tags)
        ? problem.tags.filter((tag): tag is string => typeof tag === "string")
        : [],
      solvedAt: typeof problem.solvedAt === "string" ? problem.solvedAt : (old?.solvedAt ?? null),
      firstSeenAt: old ? old.firstSeenAt : now,
    });
  }
}

module.exports = { getSolvedProblems, syncSolvedProblems };
