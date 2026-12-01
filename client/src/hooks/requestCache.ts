import { readJsonResponse } from "../api";

const CACHE_TTL = 5 * 60 * 1000;
type CacheEntry = {
  controller: AbortController;
  consumers: number;
  expiresAt: number;
  settled: boolean;
  promise?: Promise<unknown>;
};
type RequestOptions<T> = {
  fetchOptions?: RequestInit;
  shouldCache?: (value: T) => boolean;
  validate?: (value: unknown) => value is T;
};

const requestCache = new Map<string, CacheEntry>();

export function getCachedRequest<T>(key: string, url: string, { fetchOptions, shouldCache, validate }: RequestOptions<T> = {}) {
  const now = Date.now();
  const cached = requestCache.get(key);

  if (cached?.promise && cached.expiresAt > now) {
    cached.consumers += 1;
    return { promise: cached.promise as Promise<T>, release: () => releaseRequest(key, cached) };
  }

  if (cached) requestCache.delete(key);

  const controller = new AbortController();
  const entry: CacheEntry = {
    controller,
    consumers: 1,
    expiresAt: now + CACHE_TTL,
    settled: false,
  };

  const promise = fetch(url, { ...fetchOptions, signal: controller.signal })

    .then(readJsonResponse<T>)
    .then((body) => {
      if (validate && !validate(body)) throw new Error("The API returned unexpected data");
      entry.expiresAt = !shouldCache || shouldCache(body) ? Date.now() + CACHE_TTL : 0;
      return body;
    })

    .then((body) => {
      entry.settled = true;
      return body;

    })

    .catch((error) => {

      entry.settled = true;
      if (requestCache.get(key) === entry) requestCache.delete(key);
      throw error;
      
    });

  entry.promise = promise;
  requestCache.set(key, entry);
  return { promise, release: () => releaseRequest(key, entry) };
}

function releaseRequest(key: string, entry: CacheEntry) {
  if (entry.consumers > 0) entry.consumers -= 1;

  if (!entry.settled && entry.consumers === 0) {
    entry.controller.abort();
    if (requestCache.get(key) === entry) requestCache.delete(key);
  }
}

export function invalidateCachedRequest(key: string) {
  const entry = requestCache.get(key);
  if (!entry) return;
  if (!entry.settled) entry.controller.abort();
  requestCache.delete(key);
}

export function invalidateCachedRequestsByPrefix(prefix: string) {
  for (const [key, entry] of requestCache.entries()) {
    if (!key.startsWith(prefix)) continue;
    if (!entry.settled) entry.controller.abort();
    requestCache.delete(key);
  }
}
