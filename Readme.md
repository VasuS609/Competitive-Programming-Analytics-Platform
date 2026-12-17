# Competitive Programming Analytics Platform

Practice Tracker is a Next.js dashboard with an Express API for public Codeforces, LeetCode, and GitHub profiles. Enter any supported username on the homepage. The app saves profile handles and preferences in the browser and fetches activity from the providers.

| Page | What you can do |
| --- | --- |
| `/` | Add or update usernames, see profile totals, and review recent activity and submissions. |
| `/progress` | Set daily targets, check today’s activity and zoom into your submission and rating history. |
| `/journey` | Explore milestones across your connected profiles. |
| `/detailed` | Review ratings, solved problems, and public GitHub repositories. |
| `/upsolving` | Browse attended Codeforces and LeetCode contests and pick problems to revisit. |

## Run locally

Use Node.js 20.19+ on the 20.x release line, 22.13+ on the 22.x release line, or 24 and later.

```sh
npm ci
npm run dev
```

Open [Practice Tracker](http://localhost:5173) and add your handles. Express runs on port 5000. Local development requires only the installed packages.

Copy `server/.env.example` to `server/.env` or `client/.env.example` to `client/.env.local` to override the defaults.

## Deploy

### Vercel

Import the Git repository as one Vercel project. Keep the Root Directory at `./`, leave install, build and output overrides off, and keep system environment variables exposed so both services receive `VERCEL=1`. The root [vercel.json](./vercel.json) uses [Vercel Services](https://vercel.com/docs/services) to install each service from its own lockfile and route `/api` and its subpaths to Express. Next.js handles all other paths.

Public profiles require no environment variables. Leave `API_ORIGIN`, `NEXT_PUBLIC_API_URL`, `CLIENT_ORIGIN` and `PORT` unset. After deployment, open `/api/health` on the site and check for `{"status":"ok"}`.

API caches, rate limits and observed solve history are local to each running instance. They can reset on cold starts. Saved profiles and daily plans remain in the browser.

### Other hosting

To run both services on one host, install and build from the repository root.

```sh
npm ci --include=dev
npm run build
```

In `server/.env`, set `NODE_ENV=production`, `CLIENT_ORIGIN` to your public site URL, and `PORT=5000`. Run `npm start` with the shell's `PORT` unset so Next.js uses port 3000. Route public HTTPS traffic to Next.js and keep Express private. Next.js forwards browser requests for `/api/*` to Express. Use `/api/health` on the website to check the connection.

For separate hosting, set each service's working directory to `client` or `server`, then run `npm ci --include=dev`, `npm run build`, and `npm start` for each. Before building the client, set `API_ORIGIN` to the Express origin reachable by Next.js, such as `https://api.example.com`. To use browser-to-Express requests, set `NEXT_PUBLIC_API_URL=https://api.example.com/api` before building and allow the website origin via `CLIENT_ORIGIN`. Each independently hosted process respects its own `PORT` environment variable.

Express applies API rate limits per client address. If your deployment sends all traffic through a fixed chain of trusted proxies, set `TRUST_PROXY_HOPS` to the actual hop count. Restrict access to Express to those proxies and configure the public edge to overwrite untrusted forwarding headers before enabling it.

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

- Codeforces refreshes all pages of public submission history. Each contest or problem set and problem index counts once, even with multiple accepted submissions.
- LeetCode lifetime totals come from profile counts. Missing totals appear as unavailable. Progress uses recent public submissions and can miss older solves. The problem table accumulates publicly available recent solves while the server is running.
- GitHub uses public push events from its API. Coverage depends on the events GitHub returns.
- Charts use UTC dates. Restarting the API clears its in-memory data.
