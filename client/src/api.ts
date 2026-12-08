import type { SyncResult } from "./contracts";
const directApiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
export const API_URL = directApiUrl || "/api";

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

export async function syncPlatform(platform: string, handle: string) {
  // The API permits unauthenticated refresh only over a direct loopback connection in development.
  const origin = process.env.NODE_ENV === "development"
    ? directApiUrl || "http://localhost:5000/api"
    : API_URL;
  return readJsonResponse<SyncResult>(await fetch(`${origin}/${platform}/sync/${encodeURIComponent(handle)}`, {
    method: "POST",
  }));
}
