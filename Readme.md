# Competitive Programming Analytics Platform

A React dashboard for Codeforces, LeetCode, and GitHub profiles. It shows solved problems, contest ratings, submission history, and an activity heatmap. The Express API fetches public platform data and caches it in memory. Saved profile handles and display preferences live in the browser.

## Run locally

Use Node.js 20.19+ on the 20.x release line, 22.13+ on the 22.x release line, or 24 and later.

```sh
npm ci
npm install
npm run dev
```

Open [the dashboard](http://localhost:5173) and add your handles. The API runs on port 5000. No database, API keys, or environment files are required for local development.

Copy `server/.env.example` to `server/.env` or `client/.env.example` to `client/.env` to override the defaults. At the repository root, `npm start` runs the API. For a production client build, run `npm run build --prefix client`. Set `CLIENT_ORIGIN` for the API in production and set `VITE_API_URL` before building the client.

## Provider access

In production, forced refresh and token-backed GitHub metrics require an operator credential. Set `PROVIDER_ACCESS_TOKEN` on the API and send it as a bearer token from a trusted server-side integration. If you use a reverse proxy, add the bearer header only after it authenticates an authorized operator. Keep both tokens out of the client bundle. Public visitors can still look up profiles and see public push activity. For local development, loopback requests can refresh profiles when no operator token is set.

When a manually configured `GITHUB_TOKEN` expires, replace it in the server environment and restart the process. This credential has no refresh grant.

## Checks

```sh
npm test
npm run typecheck
npm run lint --prefix client
npm run build --prefix client
```

## Activity coverage

- Codeforces uses public submission history and counts distinct problems separately from accepted submissions.
- LeetCode supplies daily submission totals and profile-level solved totals. The problem table accumulates publicly available recent solves while the server is running.
- GitHub uses public push events from its API. Coverage depends on the events GitHub returns.
- Charts use UTC dates. Restarting the API clears its in-memory data.
