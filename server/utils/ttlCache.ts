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

        // Reuse an ongoing request
        if (!forceRefresh && running) {
            return running;
        }

        // Return cached data if it hasn't expired
        if (!forceRefresh && previous && previous.expiresAt > Date.now()) {
            return previous.value;
        }

        // Start a new request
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

                // Remove the oldest entry if the cache is full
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

    return { get };
}