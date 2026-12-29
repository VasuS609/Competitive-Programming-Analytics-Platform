# Practice Tracker

Set a daily practice goal, track your work across **Codeforces**, **LeetCode**, and **GitHub**, and pick a missed contest problem to solve next.

## Plan a practice session

1. **Home** (`/`) — Add one or more public handles and review recent activity.
2. **Progress** (`/progress`) — Set today’s goals, compare activity with yesterday, and check your contest rating trends. Daily activity uses UTC.
3. **Upsolving** (`/upsolving`) — Choose a problem you missed in a Codeforces or LeetCode contest and try it again.
4. **Platform details** (`/detailed`) — Review solved problems, submissions, ratings, and public repositories by account.

No account required. Your profile handles and daily plan are saved in your browser.

## Get started

Requires Node.js **20.19+**, **22.13+**, or **24+**.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The root install includes both the client and server. The development command starts Next.js and the Express API together. Check [localhost:5000/api/health](http://localhost:5000/api/health) to verify the API is running.

Basic local use needs no credentials. Optional server and client settings are documented in [`server/.env.example`](./server/.env.example) and [`client/.env.example`](./client/.env.example).

## Data and storage

The dashboard uses public platform APIs. Recent submissions and GitHub push events may cover only part of your activity history. The server keeps API caches and observed solve history in memory, so they reset on restart. Your saved handles and daily plan stay in the browser you used to enter them.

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
