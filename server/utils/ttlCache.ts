export type RefreshOptions = { forceRefresh?: boolean };
type CacheOptions<T> = { ttlMs?: number; maxEntries?: number; shouldCache?: (value: T) => boolean };

export function createTtlCache<T>({
  ttlMs = 10 * 60 * 1000,
  maxEntries = 100,
  shouldCache = () => true,
}: CacheOptions<T> = {}) {
  const values = new Map<string, { value: T; expiresAt: number }>();
  const pending = new Map<string, Promise<T>>();

  async function get(
    key: string,
    load: (previous?: T) => T | Promise<T>,
    { forceRefresh = false }: RefreshOptions = {},
  ): Promise<T> {
    const running = pending.get(key);
    if (running && !forceRefresh) return running;

    const previous = values.get(key);

    if (!forceRefresh && previous && previous.expiresAt > Date.now()) return previous.value;

    const request = Promise.resolve()
      .then(() => load(previous?.value))
      .then((value) => {
        // A refresh may have started while this request was still running.
        if (pending.get(key) === request) {
          values.delete(key);
          if (shouldCache(value)) values.set(key, { value, expiresAt: Date.now() + ttlMs });
          const oldest = values.keys().next();
          if (values.size > maxEntries && !oldest.done) values.delete(oldest.value);
        }
        return value;
      })
      .finally(() => {
        if (pending.get(key) === request) pending.delete(key);
      });

    pending.set(key, request);

    return request;
  }

  return { get };
}
