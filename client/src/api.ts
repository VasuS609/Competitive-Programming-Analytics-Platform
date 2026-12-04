import type { SyncResult } from "./contracts";
export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:5000/api" : "/api")
).replace(/\/$/, "");

export async function request<T = unknown>(path: string, options?: RequestInit): Promise<T> {
  return readJsonResponse<T>(await fetch(`${API_URL}${path}`, options));
}

export async function readJsonResponse<T = unknown>(response: Response): Promise<T> {
  let body;
  try {
    body = await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    if (response.ok) throw new Error("The API returned an invalid JSON response", { cause: error });
  }
  if (!response.ok) {
    throw new Error(body?.error || body?.message || `Request failed (HTTP ${response.status})`);
  }
  return body as T;
}

export function syncPlatform(platform: string, handle: string) {
  return request<SyncResult>(`/${platform}/sync/${encodeURIComponent(handle)}`, { method: "POST" });
}
