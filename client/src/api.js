export const API_URL = import.meta.env?.VITE_API_URL || "http://localhost:5000/api";

/** @param {string} path @param {RequestInit} [options] */
export async function request(path, options) {
  return readJsonResponse(await fetch(`${API_URL}${path}`, options));
}

/** @param {Response} response */
export async function readJsonResponse(response) {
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
  return body;
}

/** @param {string} platform @param {string} handle */
export function syncPlatform(platform, handle) {
  return request(`/${platform}/sync/${encodeURIComponent(handle)}`, { method: "POST" });
}
