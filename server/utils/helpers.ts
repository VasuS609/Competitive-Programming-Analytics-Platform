import { isRecord } from "../types";

function parseSubmissionDays(value: unknown): number {
  if (value === undefined) return 7;

  const days = Number(value);

  if (!Number.isInteger(days) || days <= 0) return 7;

  return Math.min(30, Math.max(1, days));
}

function normalizeStats(platform: string, data: unknown, handle: string) {
  const source = isRecord(data) ? data : {};
  const total = source.problemSolved ?? source.totalSolved;
  const solved = total == null ? null : parseCount(total);
  const ratingValue = source.rating ?? source.currentRating;
  const ratingNumber = ratingValue == null || ratingValue === "" ? null : Number(ratingValue);
  const rating = Number.isFinite(ratingNumber) ? ratingNumber : null;
  const currentRatingValue = source.currentRating ?? rating;
  const currentRatingNumber =
    currentRatingValue == null || currentRatingValue === "" ? null : Number(currentRatingValue);
  const problems = Array.isArray(source.problems) ? source.problems.map(normalizeProblem) : [];
  const breakdown = buildProblemBreakdown(problems);

  return {
    ...source,
    platform,
    handle: source.handle || source.username || source.name || handle,
    username: source.username || source.name || source.handle || handle,
    solved,
    problemSolved: solved,
    totalSolved: solved,
    rating,
    currentRating: Number.isFinite(currentRatingNumber) ? currentRatingNumber : null,
    rank: source.rank || source.globalRank || null,
    problems,
    problemBreakdown: breakdown,
  };
}

function parseCount(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value !== "string") return 0;

  const normalized = value.trim().replace(/,/g, "").toUpperCase();
  const match = normalized.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/);

  if (!match) return 0;

  const suffix = match[2];
  const multiplier = suffix === "K" ? 1e3 : suffix === "M" ? 1e6 : suffix === "B" ? 1e9 : 1;
  return Math.round(Number(match[1]) * multiplier) || 0;
}

function normalizeProblem(problem: unknown) {
  const source = isRecord(problem) ? problem : {};
  const tags = source.tags ?? source.topicTags ?? source.topics ?? [];

  const normalizedTags = Array.isArray(tags)
    ? tags
        .map((tag) =>
          typeof tag === "string"
            ? tag
            : isRecord(tag) && typeof tag.name === "string"
              ? tag.name
              : "",
        )
        .filter(Boolean)
    : String(tags)
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);

  const difficulty = source.difficulty ?? source.level ?? source.levelName ?? null;
  const ratingValue = source.rating ?? source.difficultyRating ?? null;
  const ratingNumber = ratingValue == null || ratingValue === "" ? null : Number(ratingValue);

  return {
    ...source,
    id: String(source.id ?? source.problemId ?? source.titleSlug ?? source.name ?? ""),
    name: source.name || source.title || source.titleSlug || "Unnamed problem",
    url: source.url || source.problemUrl || null,
    rating: Number.isFinite(ratingNumber) ? ratingNumber : null,
    difficulty: difficulty === null ? null : String(difficulty),
    level: difficulty === null ? null : String(difficulty),
    tags: normalizedTags,
  };
}

function buildProblemBreakdown(
  problems: Array<{ difficulty: string | null; rating: number | null; tags: string[] }>,
) {
  const breakdown: {
    byDifficulty: Record<string, number>;
    byRating: Record<string, number>;
    byTag: Record<string, number>;
  } = { byDifficulty: {}, byRating: {}, byTag: {} };

  for (const problem of problems) {
    if (problem.difficulty) {
      breakdown.byDifficulty[problem.difficulty] =
        (breakdown.byDifficulty[problem.difficulty] || 0) + 1;
    }

    if (problem.rating !== null) {
      const rating = String(problem.rating);
      breakdown.byRating[rating] = (breakdown.byRating[rating] || 0) + 1;
    }
    for (const tag of problem.tags) {
      breakdown.byTag[tag] = (breakdown.byTag[tag] || 0) + 1;
    }
  }
  return breakdown;
}

// Treat capitalization and surrounding spaces as the same handle.

function handleKey(handle: unknown): string {
  return String(handle ?? "")
    .trim()
    .toLowerCase();
}

const IGNORED_VERDICTS = new Set(["COMPILATION_ERROR", "SKIPPED", "TESTING", "CHALLENGED"]);

function classifyVerdict(verdict: unknown): "accepted" | "ignored" | "notAccepted" {
  if (typeof verdict !== "string") return "notAccepted";
  if (verdict === "OK") return "accepted";
  if (IGNORED_VERDICTS.has(verdict)) return "ignored";
  return "notAccepted";
}

module.exports = {
  handleKey,
  parseSubmissionDays,
  normalizeStats,
  normalizeProblem,
  parseCount,
  classifyVerdict,
};
