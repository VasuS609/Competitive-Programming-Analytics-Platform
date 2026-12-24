export type RefreshOptions = {
  forceRefresh?: boolean;
};

type CacheOptions<T> = {
  ttlMs?: number;
  maxEntries?: number;
  shouldCache?: (value: T) => boolean;
};

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

export function createTtlCache<T>({
  ttlMs = 5 * 60 * 1000,
  maxEntries = 100,
  shouldCache = () => true
  
}: CacheOptions<T> = {}) {

  const values = new Map<string, CacheEntry<T>>();
  const pending = new Map<string, Promise<T>>();

  async function get(
    
    key: string,
    load: (previous?: T) => T | Promise<T>,
    { forceRefresh = false }: RefreshOptions = {}

  ): Promise<T> {

    const running = pending.get(key);
    const previous = values.get(key);

    if (!forceRefresh && running) {
      return running;
    }

    if (!forceRefresh && previous && previous.expiresAt > Date.now()) {
      return previous.value;
    }

    const request: Promise<T> = Promise.resolve().then(async () => {
      try {
        const value = await load(previous?.value);

        // Ignore cache updates from older requests
        if (pending.get(key) !== request) {
          return value;
        }

        values.delete(key);

        if (shouldCache(value)) {
          values.set(key, {
            value,
            expiresAt: Date.now() + ttlMs
          });
        }

        if (values.size > maxEntries) {
          const oldest = values.keys().next();

          if (!oldest.done) {
            values.delete(oldest.value);
          }
        }

        return value;

      } finally {
        if (pending.get(key) === request) {
          pending.delete(key);
        }
      }
    });

    pending.set(key, request);

    return request;
  }

  function invalidate(matches: (key: string) => boolean) {
    for (const key of values.keys()) {
      if (matches(key)) values.delete(key);
    }
    // Removing pending entries prevents late responses from repopulating the cache.
    for (const key of pending.keys()) {
      if (matches(key)) pending.delete(key);
    }
  }

  return { get, invalidate };
}
