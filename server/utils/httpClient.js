
const DEFAULT_TIMEOUT_MS = 9000;
const { setTimeout: delay } = require("node:timers/promises");
const retryWindows = new Map();
const CODEFORCES_ORIGIN = "https://codeforces.com";
const CODEFORCES_INTERVAL_MS = 2000;
let nextCodeforcesCall = 0;

function retryDelay(response) {
  const header = response.headers.get("retry-after");
  if (header !== null) {
    const seconds = Number(header);
    const milliseconds = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
    if (Number.isFinite(milliseconds)) return Math.max(0, milliseconds);
  }
  if (response.headers.get("x-ratelimit-remaining") === "0") {
    const reset = Number(response.headers.get("x-ratelimit-reset"));
    if (reset > 0) return Math.max(0, reset * 1000 - Date.now());
  }
  return 1000;
}

async function fetchUpstream(url, options, { retry = false } = {}) {
  const endpoint = new URL(url);
  const budget = endpoint.origin + (endpoint.pathname === "/graphql" ? "/graphql" : "");
  for (let attempt = 0; ; attempt += 1) {
    const availableAt = retryWindows.get(budget);
    const remaining = (availableAt || 0) - Date.now();
    if (remaining > 0) {
      if (!retry || remaining > 1500 || attempt > 1) {
        throw Object.assign(new Error("Upstream rate limit reached"), {
          status: 429, retryAfter: Math.ceil(remaining / 1000),
        });
      }
      await delay(remaining, undefined, { signal: options.signal });
      const extendedWait = (retryWindows.get(budget) || 0) - Date.now();
      if (extendedWait > 0) {
        throw Object.assign(new Error("Upstream rate limit reached"), {
          status: 429, retryAfter: Math.ceil(extendedWait / 1000),
        });
      }
    }
    retryWindows.delete(budget);
    let response;
    try {
      if (endpoint.origin === CODEFORCES_ORIGIN) {
        while (nextCodeforcesCall > Date.now()) {
          const wait = nextCodeforcesCall - Date.now();
          await delay(Math.max(0, wait), undefined, { signal: options.signal });
        }
        options.signal?.throwIfAborted();
        nextCodeforcesCall = Date.now() + CODEFORCES_INTERVAL_MS;
      }
      response = await fetch(url, options);
    } catch (error) {
      if (!retry || attempt >= 2 || error.status || options.signal?.aborted) throw error;
      await delay(100 * (attempt + 1) + Math.random() * 100, undefined, { signal: options.signal });
      continue;
    }
    const limited = response.status === 429 || (response.status === 403 && (
      response.headers.has("retry-after") || response.headers.get("x-ratelimit-remaining") === "0"
    ));
    if (limited) {
      const wait = Math.max(100, retryDelay(response));
      retryWindows.set(budget, Math.max(Date.now() + wait, retryWindows.get(budget) || 0));
      await response.body?.cancel();
      if (retry && attempt < 2 && wait <= 1500) continue;
      throw Object.assign(new Error("Upstream rate limit reached"), {
        status: 429, retryAfter: Math.ceil(wait / 1000),
      });
    }
    if (!retry || attempt >= 2 || ![500, 502, 503, 504].includes(response.status)) return response;
    await response.body?.cancel();
    const wait = response.headers.has("retry-after") ? retryDelay(response) :
      100 * (attempt + 1) + Math.random() * 100;
    if (wait > 1500) {
      throw Object.assign(new Error("Upstream service is temporarily unavailable"), {
        status: 503, retryAfter: Math.ceil(wait / 1000),
      });
    }
    await delay(wait, undefined, { signal: options.signal });
  }
}

/**
 * Fetch a URL and return the parsed JSON body.
 * @param {string} url
 * @param {object} [options]
 * @param {Record<string,string>} [options.headers]
 * @param {number} [options.timeoutMs]
 * @param {(body: object, response: Response) => void} [options.validate]
 *   Optional extra validation after a successful fetch (throws on bad data).
 * @returns {Promise<any>}
 */

async function fetchJson(url, { headers = {}, method = "GET", body: requestBody, timeoutMs = DEFAULT_TIMEOUT_MS, validate, retry = method === "GET" } = {}) {

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  let body;

  try {

    response = await fetchUpstream(url, { method, headers, body: requestBody, signal: controller.signal }, { retry });
    body = await response.json();

  } catch (error) {

    if (controller.signal.aborted) {
      throw Object.assign(new Error(`Request timed out: ${url}`), { status: 504 });
    }
    if (error.status) throw error;

    if (!response || response.ok) {
      throw Object.assign(new Error("Invalid or unavailable upstream response", { cause: error }), { status: 502 });
    }

  } finally {

    clearTimeout(timer);
    
  }

  if (new URL(url).origin === CODEFORCES_ORIGIN && body?.status === "FAILED" && body.comment === "Call limit exceeded") {
    throw Object.assign(new Error("Codeforces rate limit reached"), { status: 429, retryAfter: 2 });
  }
  if (!response.ok) {

    const message = body?.message || body?.comment || body?.error || `HTTP ${response.status}`;
    const e = new Error(message);
    e.status = response.status;
    throw e;

  }

  if (validate) validate(body, response);

  return body;
}

module.exports = { fetchJson, fetchUpstream, DEFAULT_TIMEOUT_MS };
