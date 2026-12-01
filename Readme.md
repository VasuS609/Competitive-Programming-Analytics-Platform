# Competitive Programming Analytics Platform

A Next.js App Router dashboard for Codeforces, LeetCode, and GitHub profiles. The dashboard and Express API are written in TypeScript. It shows solved problems, contest ratings, submission history, and an activity heatmap. The Express API fetches public platform data and caches it in memory. Saved profile handles and display preferences live in the browser.

## Run locally

Use Node.js 20.19+ on the 20.x release line, 22.13+ on the 22.x release line, or 24 and later.

```sh
npm ci
npm run dev
```

Open [the dashboard](http://localhost:5173) and add your handles. The API runs on port 5000. Next.js runs on the same local URL the dashboard used before migration, so this browser can reuse its saved profiles and goals. No database, API keys, or environment files are required for local development.

Copy `server/.env.example` to `server/.env` or `client/.env.example` to `client/.env.local` to override the defaults.

`npm run build` builds the API and the Next.js app. `npm start` runs both production builds, with Next.js on port 3000 and the API on port 5000 by default. Set `NODE_ENV=production` on the API and set `CLIENT_ORIGIN` to the deployed dashboard origin.

Production client requests use same-origin `/api` through a Next.js rewrite by default. Set `API_ORIGIN` before building when the Express API is hosted at another origin. Set `NEXT_PUBLIC_API_URL` before building if the browser should connect directly to a different API URL.

## Provider access

In production, forced refresh and token-backed GitHub metrics require an operator credential. Set `PROVIDER_ACCESS_TOKEN` on the API and send it as a bearer token from a trusted server-side integration. If you use a reverse proxy, add the bearer header only after it authenticates an authorized operator. Keep both tokens out of the client bundle. Public visitors can still look up profiles and see public push activity. For local development, loopback requests can refresh profiles when no operator token is set.

When a manually configured `GITHUB_TOKEN` expires, replace it in the server environment and restart the process. This credential has no refresh grant.

## Checks

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

## Activity coverage

- Codeforces uses public submission history and counts distinct problems separately from accepted submissions.
- LeetCode supplies daily submission totals and profile-level solved totals. The problem table accumulates publicly available recent solves while the server is running.
- GitHub uses public push events from its API. Coverage depends on the events GitHub returns.
- Charts use UTC dates. Restarting the API clears its in-memory data.
