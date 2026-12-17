const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");

test("Vercel serves same-origin API requests without a configured client URL", async (t) => {
  process.env.VERCEL = "1";
  process.env.NODE_ENV = "production";
  process.env.DOTENV_CONFIG_QUIET = "true";
  process.env.CLIENT_ORIGIN = "";
  process.env.TRUST_PROXY_HOPS = "";

  const app = require("../index.js");
  assert.equal(app.server, undefined);
  assert.equal(app.get("trust proxy"), 1);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");

  const host = "127.0.0.1:" + server.address().port;
  const health = "http://" + host + "/api/health";
  const origin = "https://" + host;
  const response = await fetch(health, { headers: { origin } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assert.deepEqual(await response.json(), { status: "ok" });

  const blocked = await fetch(health, { headers: { origin: "https://other.example" } });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get("access-control-allow-origin"), null);
});
