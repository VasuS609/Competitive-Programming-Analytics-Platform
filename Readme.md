# Practice Tracker

Your competitive programming practice, in one place. Track public activity across **Codeforces**, **LeetCode**, and **GitHub**—spot your progress, plan what’s next, and find contest problems to revisit.

## What’s inside

- **Practice overview** — recent activity and profile stats at a glance.
- **Progress** — daily goals, activity history, and rating trends.
- **Your journey** — milestones across your connected profiles.
- **Platform details** — ratings, solved problems, submissions, and public repositories.
- **Upsolving** — revisit problems from Codeforces and LeetCode contests.

No account required. Your profile handles and daily plan are saved in your browser.

## Get started

Requires Node.js **20.19+**, **22.13+**, or **24+**.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The app starts the Next.js frontend and Express API together; the API listens on port `5000`.

Basic local use needs no credentials. Optional server and client settings are documented in [`server/.env.example`](./server/.env.example) and [`client/.env.example`](./client/.env.example).

## Deploy on Vercel

Import the repository as one Vercel project using the Other preset and keep the Root Directory at `./`. Leave the install, build and output overrides disabled. Keep Vercel system environment variables exposed so the build and function receive `VERCEL=1`.

The root [vercel.json](./vercel.json) routes `/api` and its subpaths to the Express function in `api/index.js`. On Vercel, Next.js exports the dashboard as static files in `client/out`. Production builds use Webpack. Local development uses Turbopack and proxies API calls to the local Express server.

Public profiles need no credentials. Leave `API_ORIGIN`, `NEXT_PUBLIC_API_URL`, `CLIENT_ORIGIN` and `PORT` unset for this setup. After deployment, check that `/api/health` returns `{"status":"ok"}` and open `/progress` directly to verify page routing.

## Tech

Next.js · React · TypeScript · Express · Recharts

## Checks

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

Activity comes from each platform’s public APIs, so coverage can vary. API caches and observed solve history are kept in memory and reset when the server restarts; your saved handles and daily plan remain in your browser.
