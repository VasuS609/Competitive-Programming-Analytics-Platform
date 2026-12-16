export const SUPPORTED_PLATFORMS = [
  { id: "codeforces", label: "Codeforces", color: "var(--codeforces)" },
  { id: "leetcode", label: "LeetCode", color: "var(--leetcode)" },
  { id: "github", label: "GitHub", color: "var(--github)" },
] as const;

export type PlatformId = (typeof SUPPORTED_PLATFORMS)[number]["id"];

export const PLATFORM_IDS = SUPPORTED_PLATFORMS.map((p) => p.id);
