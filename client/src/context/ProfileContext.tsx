"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { ProfileContext } from "./profile-context";
import { PLATFORM_IDS, type PlatformId } from "../config/platforms";
import type { Profile } from "../contracts";

const STORAGE_KEY = "dsa-tracker:profile:v1";
const DEFAULT_PROFILE: Profile = {
  activePlatform: "codeforces",
  days: 7,
  handles: { codeforces: "", leetcode: "", github: "" },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function readProfile(): Profile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved: unknown = raw ? JSON.parse(raw) : null;
    if (!isRecord(saved) || !isRecord(saved.handles)) return DEFAULT_PROFILE;
    const activePlatform = PLATFORM_IDS.find((id) => id === saved.activePlatform);
    if (!activePlatform) return DEFAULT_PROFILE;
    const handles = { ...DEFAULT_PROFILE.handles };
    for (const platform of PLATFORM_IDS) {
      const value = saved.handles[platform];
      if (typeof value !== "string" || value.trim().length > 40) return DEFAULT_PROFILE;
      handles[platform] = value.trim();
    }
    return { activePlatform, handles, days: saved.days === 30 ? 30 : 7 };
  } catch {
    return DEFAULT_PROFILE;
  }
}

const subscribe = () => () => {};

export function ProfileProvider({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [profile, setProfile] = useState(readProfile);

  function updateProfile(update: (previous: Profile) => Profile) {
    setProfile((previous) => {
      const next = update(previous);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // The current profile stays available when browser storage is blocked.
      }
      return next;
    });
  }

  function setHandle(platform: PlatformId, value: string) {
    const handle = value.trim();
    if (handle.length > 40) return;
    updateProfile((previous) => ({
      ...previous,
      handles: { ...previous.handles, [platform]: handle },
    }));
  }

  return (
    <ProfileContext.Provider
      value={{
        ...(ready ? profile : DEFAULT_PROFILE),
        ready,
        setActivePlatform: (activePlatform) =>
          updateProfile((previous) => ({ ...previous, activePlatform })),
        setHandle,
        setDays: (days) => updateProfile((previous) => ({ ...previous, days })),
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}
