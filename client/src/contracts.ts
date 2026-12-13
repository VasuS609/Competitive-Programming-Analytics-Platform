import type { PlatformId } from "./config/platforms";

export type Handles = Record<PlatformId, string>;
export type Profile = { activePlatform: PlatformId; days: 7 | 30; handles: Handles };
export type ProfileContextValue = Profile & {
  ready: boolean;
  setActivePlatform: (platform: PlatformId) => void;
  setHandles: (handles: Handles) => void;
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
  problemSolved?: number | null;
  totalSolved?: number | null;
  easySolved?: number | null;
  mediumSolved?: number | null;
  hardSolved?: number | null;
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
  totalSolved: number | null;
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
