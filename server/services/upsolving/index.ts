import { createTtlCache } from "../../utils/ttlCache";
import { codeforces } from "./upsolvingCf";
import { leetcode } from "./upsolvingLC";

export type UpsolvingProblem = {
  name: string;
  url: string;
  attempted: boolean;
  rating?: number | null;
  tags?: string[];
  wrongAttempts?: number;
  lastVerdict?: string | null;
};

export type UpsolvingResult = {
  contests: Array<{ id: string; name: string; date: string | null }>;
  selected?: string;
  problems: UpsolvingProblem[];
  currentRating?: number | null;
  recommendedProblem?: UpsolvingProblem | null;
  solved?: number;
  total?: number;
  note?: string;
  unverified?: boolean;
  contestScore?: { solved: number; total: number };
  isPartial?: boolean;
};

const upsolvingCache = createTtlCache<UpsolvingResult>({
  ttlMs: 5 * 60 * 1000,
  maxEntries: 100,
  shouldCache: (data) => !data.isPartial,
});

export function queue(problems: 
  Array<UpsolvingProblem & 
  { solved: boolean }>): UpsolvingProblem[] {
  return problems.filter((problem) => !problem.solved).slice(0, 3);
}

export function getCFUpsolving(handle: string, contest = ""): Promise<UpsolvingResult> {
  const username = handle.trim().toLowerCase();
  const selected = contest.trim();

  return upsolvingCache.get(
    `codeforces:${username}:${selected}`,
    () => codeforces(username, selected),
  );
}

export function getLCUpsolving(handle: string, contest = ""): Promise<UpsolvingResult> {
  const username = handle.trim();
  const selected = contest.trim();

  return upsolvingCache.get(
    `leetcode:${username.toLowerCase()}:${selected}`,
    () => leetcode(username, selected),
  );
}

export function getUpsolving(platform: string, handle: string, contest = ""): Promise<UpsolvingResult> {
  const normalizedPlatform = platform.trim().toLowerCase();

  if (!handle.trim()) {
    throw Object.assign(new Error("A platform handle is required"), { status: 400 });
  }


  if (normalizedPlatform === "codeforces") return getCFUpsolving(handle, contest);
  if (normalizedPlatform === "leetcode") return getLCUpsolving(handle, contest);


  throw Object.assign(new Error(`Platform '${normalizedPlatform}' is not supported`), { status: 404 });
}

export function invalidateUpsolving(platform: string, handle: string): void {
  const normalizedPlatform = platform.trim().toLowerCase();
  const normalizedHandle = handle.trim().toLowerCase();

  if (!normalizedHandle) return;
  
  upsolvingCache.invalidate((key) => key.startsWith(`${normalizedPlatform}:${normalizedHandle}:`));
}
