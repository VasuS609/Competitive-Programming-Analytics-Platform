import { setTimeout as delay } from "node:timers/promises";
import { errorDetails, isRecord } from "../types.js";

export const DEFAULT_TIMEOUT_MS = 12000;
const retryWindows = new Map<string, number>();
const CODEFORCES_ORIGIN = "https://codeforces.com";
const CODEFORCES_INTERVAL_MS = 2000;
let nextCodeforcesCall = 0;

function retryDelay(response: Response) {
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

export async function fetchUpstream(url: string, options: RequestInit, { retry = false }: { retry?: boolean } = {}): Promise<Response> {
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

      await delay(remaining, undefined, { signal: options.signal ?? undefined });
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
          await delay(Math.max(0, wait), undefined, { signal: options.signal ?? undefined });

        }

        options.signal?.throwIfAborted();
        nextCodeforcesCall = Date.now() + CODEFORCES_INTERVAL_MS;
      }

      response = await fetch(url, options);

    } catch (error) {
      const err = errorDetails(error);

      if (!retry || attempt >= 2 || err.status || options.signal?.aborted) throw error;
     
      await delay(100 * (attempt + 1) + Math.random() * 100, undefined, {
         signal: options.signal ?? undefined 
        });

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
      throw Object.assign(new Error("Upstream service is temporarily unavailable"), 
      {
        status: 503, retryAfter: Math.ceil(wait / 1000),
      });

    }

    await delay(wait, undefined, { signal: options.signal ?? undefined });
  }
}

type JsonOptions<T> = RequestInit & {
  timeoutMs?: number;
  retry?: boolean;
  validate?: (value: unknown) => value is T;
};

export async function fetchJson<T = unknown>(

  url: string,
  options: JsonOptions<T> = {},

): Promise<T> {

  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    method = "GET",
    retry = method === "GET",
    validate,
    signal: caller,
    ...request
  } = options;

  const controller = new AbortController();

  const signal = caller ? AbortSignal.any([caller, controller.signal]) : controller.signal;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {

    const response = await fetchUpstream(url, { ...request, method, signal }, { retry });
    const body: unknown = await response.json().catch((error: unknown) => {
      if (response.ok || signal.aborted) throw error;
      return null;

    });

    const fields = isRecord(body) ? body : {};

    if (new URL(url).origin === CODEFORCES_ORIGIN && fields.comment === "Call limit exceeded") {
      throw Object.assign(
        new Error("Codeforces rate limit reached"), {
           status: 429, retryAfter: 2 
          });
    }

    if (!response.ok) {
      
      const message = [fields.message, fields.comment, fields.error].find(
        (field): field is string => typeof field === "string",
      );

      throw Object.assign(new Error(message || `HTTP ${response.status}`), { status: response.status });
    }

    if (validate && !validate(body)) {
      throw Object.assign(new Error("Invalid API response"), { status: 502 });
    }

    return body as T;

  } catch (error) {

    if (caller?.aborted) throw caller.reason;

    if (controller.signal.aborted) {

      throw Object.assign(new Error("Upstream request timed out"), { status: 504 });
    }

    if (errorDetails(error).status) throw error;

    throw Object.assign(new Error("Invalid or unavailable upstream response", { cause: error }), {
      status: 502,

    });

  } finally {
    clearTimeout(timer);
  }
}
