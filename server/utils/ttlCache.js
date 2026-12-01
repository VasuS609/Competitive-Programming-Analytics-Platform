function createTtlCache({ ttlMs = 10 * 60 * 1000, maxEntries = 100, shouldCache = () => true } = {}) {
  const values = new Map();
  const pending = new Map();

  async function get(key, load, { forceRefresh = false } = {}) {

    if (pending.has(key) && !forceRefresh) return pending.get(key);

    const previous = values.get(key);

    if (!forceRefresh && previous?.expiresAt > Date.now()) return previous.value;

    let request;
    request = Promise.resolve().then(() => load(previous?.value)).then((value) => {

      if (pending.get(key) === request) {
        values.delete(key);
        if (shouldCache(value)) values.set(key, { value, expiresAt: Date.now() + ttlMs });
        if (values.size > maxEntries) values.delete(values.keys().next().value);
      }
      return value;

    }).finally(() => {
      if (pending.get(key) === request) pending.delete(key);
    });

    pending.set(key, request);
    
    return request;
  }

  return { get };
}

module.exports = { createTtlCache };
