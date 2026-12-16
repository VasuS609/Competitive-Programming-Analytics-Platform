const test = require("node:test");
const assert = require("node:assert/strict");
const { createTtlCache } = require("../utils/ttlCache");

test("forceRefresh starts a fresh load while another load is pending", async () => {
  const cache = createTtlCache();
  let resolveInitial;
  let markInitialStarted;
  const initialStarted = new Promise((resolve) => {
    markInitialStarted = resolve;
  });

  const initial = cache.get(
    "handle",
    () =>
      new Promise((resolve) => {
        resolveInitial = resolve;
        markInitialStarted();
      }),
  );

  await initialStarted;

  const refreshed = await cache.get("handle", async () => "fresh", { forceRefresh: true });
  assert.equal(refreshed, "fresh");

  resolveInitial("stale");
  assert.equal(await initial, "stale");
  assert.equal(await cache.get("handle", async () => "unexpected"), "fresh");
});

test("an invalidated pending load cannot repopulate its cache", async () => {
  const cache = createTtlCache();
  let resolve;
  const pending = cache.get("old", () => new Promise(done => { resolve = done; }));
  await Promise.resolve();
  cache.invalidate(key => key === "old");
  resolve("stale");
  await pending;
  assert.equal(await cache.get("old", () => "fresh"), "fresh");
});
