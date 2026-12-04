import type { PlatformId } from "./config/platforms";

export type Handles = Record<PlatformId, string>;
export type Profile = { activePlatform: PlatformId; days: 7 | 30; handles: Handles };
export type ProfileContextValue = Profile & {
  ready: boolean;
  setActivePlatform: (platform: PlatformId) => void;
  setHandle: (platform: PlatformId, handle: string) => void;
  setDays: (days: 7 | 30) => void;
};

export type ProfilePanelProps = { handle: string; platform: PlatformId; title: string };
export type RequestState<T> = { data: T | null; error: Error | null; key: string };
export type PlatformStatus = { ok: boolean; error?: string };
export type PlatformStatuses = Partial<Record<PlatformId, PlatformStatus>>;
export type Problem = {
  id: string | number;
  name: string;
  url?: string | null;
  index?: string;
  difficulty?: string | null;
  level?: string | null;
  rating?: number | null;
  tags?: string[];
  stars?: number;
  solvedAt?: string | null;
};
export type Milestone = { id: string; date: string; title: string; detail: string };
export type ProfileStats = {
  platform: PlatformId;
  username?: string;
  name?: string;
  handle: string;
  rating?: number | null;
  currentRating?: number | null;
  rank?: string | number | null;
  globalRank?: number | null;
  problemSolved?: number;
  totalSolved?: number;
  easySolved?: number;
  mediumSolved?: number;
  hardSolved?: number;
  totalPushes?: number;
  publicRepos?: number;
  followers?: number;
  following?: number;
  problems?: Problem[];
  repositories?: Problem[];
  journey?: Milestone[];
  availability?: Record<string, boolean>;
};

export type SyncResult = {
  platform: PlatformId;
  handle: string;
  syncedCount: number;
  syncedAt: string;
};
export type PlatformSyncEvent = CustomEvent<{
  platform: PlatformId;
  handle: string;
  data: SyncResult;
}>;
declare global {
  interface WindowEventMap {
    "platform-sync": PlatformSyncEvent;
  }
}
export type RatingPoint = { date: string; rating: number };
export type ActivityResponse = {
  availableFrom?: string;
  daily: {
    date: string;
    submissions: number;
    acceptedSubmissions: number | null;
    nonAcceptedSubmissions: number | null;
  }[];
};
export type CombinedActivity = {
  daily: {
    date: string;
    submissions: number;
    accepted: number | null;
    nonAccepted: number | null;
  }[];
  platformStatus: PlatformStatuses;
};
export type DomainId = "dsa" | "cp" | "dev";
export type Domain = {
  id: DomainId;
  name: string;
  platform: PlatformId;
  source: string;
  color: string;
};
export type Goals = Partial<Record<DomainId, number>>;
export type ProgressDay = {
  date: string;
  activeDay: boolean | null;
  points?: number | null;
  solved?: number | null;
  commit?: number | null;
  openedPR?: number | null;
  review?: number | null;
  issue?: number | null;
};
export type ProgressWeek = {
  week: string;
  points: number | null;
  complete: boolean;
  repositories?: number | null;
  activeDays?: number | null;
};
export type ProgressDomain = {
  daily: ProgressDay[];
  weekly: ProgressWeek[];
  coverage: { from: string; to: string; complete: boolean; reason?: string };
  baselineMedian: number | null;
};
export type ProgressRules = {
  dsa: { easy: number; medium: number; hard: number; unknown: number };
  cp: {
    near: number;
    stretch: number;
    belowPoints: number;
    nearPoints: number;
    stretchPoints: number;
    abovePoints: number;
    unratedPoints: number;
  };
  dev: { commit: number; commitCap: number; openedPR: number; review: number; issue: number };
  calendar: {
    baselineWeeks: number;
    minimumWeeks: number;
    nearFraction: number;
    ratingMonths: number;
  };
  range: { minWeeks: number; maxWeeks: number };
  goals: Record<DomainId, number>;
};
export type ProgressData = {
  range: { from: string; to: string; weeks: number };
  dsa: ProgressDomain & { unknownDifficulty: number | null };
  cp: ProgressDomain & {
    upsolved: number | null;
    contests: { month: string; count: number }[] | null;
    ratingTrend: RatingPoint[] | null;
  };
  dev: ProgressDomain;
  activeDays: ProgressDay[];
  platformStatus: PlatformStatuses;
  rules: ProgressRules;
};
