import { fetchJson } from "../../utils/httpClient";
import type { History } from "../metrics/history";
const { getGithubPushHistory } = require("./githubService");

type Calendar = { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] };
type Calendars = Record<string, { contributionCalendar: Calendar }>;

async function queryUser<User>(handle: string, token: string, fields: string) {
  const result = await fetchJson<{ data?: { user?: User }; errors?: unknown[] }>(
    "https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `query History($login: String!) { user(login: $login) { ${fields} } }`,
        variables: { login: handle },
      }),
    });
  if (!result.data?.user || result.errors?.length) throw new Error("Missing contribution history");
  return result.data.user;
}

async function contributions(handle: string, token: string): Promise<History> {
  const { createdAt } = await queryUser<{ createdAt: string }>(handle, token, "createdAt");
  const years: string[] = [];
  const now = new Date();
  for (let year = new Date(createdAt).getUTCFullYear(); year <= now.getUTCFullYear(); year++) {
    const end = year === now.getUTCFullYear() ? now.toISOString() : year + "-12-31T23:59:59Z";
    years.push(`y${year}: contributionsCollection(
      from: "${year}-01-01T00:00:00Z", to: "${end}"
    ) { contributionCalendar { weeks { contributionDays { date contributionCount } } } }`);
  }
  const user = await queryUser<Calendars>(handle, token, years.join("\n"));
  const counts: History["counts"] = {};
  for (const { contributionCalendar } of Object.values(user)) {
    for (const week of contributionCalendar.weeks) {
      for (const day of week.contributionDays) {
        if (day.contributionCount) counts[day.date] = day.contributionCount;
      }
    }
  }
  return { counts, from: createdAt.slice(0, 10), unit: "contributions" };
}

export async function githubHistory(handle: string, token?: string): Promise<History> {
  if (token) {
    try {
      return await contributions(handle, token);
    } catch {
      // Public push events still provide recent activity if GraphQL is unavailable.
    }
  }
  const { counts, from } = await getGithubPushHistory(handle);
  return { counts, from, unit: "pushes" };
}
