export type Platform = "codeforces" | "leetcode" | "github";

export type FetchJsonOptions<T> = RequestInit & {
  timeoutMs ?: number;
  retry ?: boolean;
  validate : (value: unknown) => value is T
}

export type DateRange = {
  from: string;
  to: string;
};

export type ErrorDetails = Error & {
  status?: number;
  retryAfter?: number;
  isUserFacing?: boolean;
  code?: string;
};

export type JsonRecord = Record<string, unknown>;

export type CodeforcesProblem = {
  contestId?: number;
  index?: string;
  name?: string;
  rating?: number;
  problemsetName?: string;
  tags?: string[];
};

export type CodeforcesSubmission = {
  id?: number;
  creationTimeSeconds?: number;
  verdict?: string;
  problem?: CodeforcesProblem;
  contestId?: number;
  author?: { participantType?: string };
  programmingLanguage?: string;
};

export function isCodeforcesSubmission(value: unknown): value is CodeforcesSubmission {
  if (
    !isRecord(value) ||
    (value.creationTimeSeconds !== undefined && typeof value.creationTimeSeconds !== "number")
  )
    return false;
  if (value.id !== undefined && typeof value.id !== "number") return false;
  if (value.problem !== undefined && !isRecord(value.problem)) return false;
  return true;
}

export type LeetCodeSubmission = {
  id?: string | number;
  timestamp: string | number;
  statusDisplay?: string;
  titleSlug?: string;
  title?: string;
  difficulty?: string | null;
};

export type MetricCoverage = DateRange & {
  complete: boolean;
  reason?: string;
};

export type MetricDay = {
  date: string;
  points: number | null;
  activeDay: boolean | null;
  solved?: number | null;
  [key: string]: string | number | boolean | null | undefined;
};

export type MetricWeek = {
  week: string;
  points: number | null;
  activeDays: number | null;
  complete: boolean;
  repositories?: number | null;
};

export function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function errorDetails(value: unknown): ErrorDetails {
  if (value instanceof Error) return value as ErrorDetails;
  if (isRecord(value)) {
    const error = new Error(
      typeof value.message === "string" ? value.message : "Unknown error",
    ) as ErrorDetails;
    if (typeof value.status === "number") error.status = value.status;
    if (typeof value.retryAfter === "number") error.retryAfter = value.retryAfter;
    if (typeof value.isUserFacing === "boolean") error.isUserFacing = value.isUserFacing;
    if (typeof value.code === "string") error.code = value.code;
    return error;
  }
  return new Error(String(value)) as ErrorDetails;
}

export function errorMessage(value: unknown): string {
  return value instanceof Error ? value.message : "Unknown error";
}
