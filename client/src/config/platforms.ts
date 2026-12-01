
export const SUPPORTED_PLATFORMS = [
  { id: "codeforces", label: "Codeforces", color: "#e4572e" },
  { id: "leetcode",   label: "LeetCode",   color: "#f2c94c" },
  { id: "github",     label: "GitHub",     color: "#24292f" },
] as const;

export type PlatformId = (typeof SUPPORTED_PLATFORMS)[number]["id"];

export const PLATFORM_IDS = SUPPORTED_PLATFORMS.map((p) => p.id);
