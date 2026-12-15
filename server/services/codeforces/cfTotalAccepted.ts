import { toSubmission } from "./cfProblem";
import type { RefreshOptions } from "../../utils/ttlCache";
import { createTtlCache } from "../../utils/ttlCache";
import { fetchJson } from "../../utils/httpClient";
import type { CodeforcesSubmission } from "../../types";
import { isCodeforcesSubmission, isRecord } from "../../types";
const { getLastNDates, safeDay } = require("../../utils/dates");

const { handleKey } = require("../../utils/helpers");
const cache = createTtlCache<CodeforcesSubmission[]>();
const PAGE_SIZE = 1000;

function fetchSubmissions(
  handle: string,
  options?: RefreshOptions,
): Promise<CodeforcesSubmission[]> {
  return cache.get(
    handleKey(handle),
    async () => {
      const seen = new Set<number>();
      const submissions: CodeforcesSubmission[] = [];
      for (let from = 1; ; from += PAGE_SIZE) {
        const body = await fetchJson<{ status: string; result: CodeforcesSubmission[] }>(
          `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=${from}&count=${PAGE_SIZE}`,
          {
            validate(value) {
              if (
                !isRecord(value) ||
                value.status !== "OK" ||
                !Array.isArray(value.result) ||
                !value.result.every(isCodeforcesSubmission)
              ) {
                const comment =
                  isRecord(value) && typeof value.comment === "string" ? value.comment : undefined;
                throw Object.assign(
                  new Error(comment || "Invalid Codeforces submission response"),
                  { status: 502 },
                );
              }
            },
          },
        );
        const start = submissions.length;
        for (const row of body.result) {
          if (row.id != null) {
            if (seen.has(row.id)) continue;
            seen.add(row.id);
          }
          submissions.push(row);
        }
        if (body.result.length < PAGE_SIZE) break;
        if (submissions.length === start) {
          throw Object.assign(new Error("Codeforces did not advance submission pagination"), {
            status: 502,
          });
        }
      }
      return submissions;
    },
    options,
  );
}

async function getCFAcceptedSubmissions(handle: string, days = 7, opts: RefreshOptions = {}) {
  const dates = new Set(getLastNDates(days));
  return (await fetchSubmissions(handle, opts))
    .filter((submission) => {
      const date = safeDay(submission.creationTimeSeconds);
      return submission.verdict === "OK" && submission.problem && date && dates.has(date);
    })
    .map(toSubmission);
}

async function getCFAcceptedActivity(handle: string, days = 7, opts: RefreshOptions = {}) {
  const rows = await getCFAcceptedSubmissions(handle, days, opts);
  const byDate: Record<string, { submissions: number; accepted: number; nonAccepted: number }> = {};

  for (const row of rows) {
    if (!row.date) continue;
    const entry = byDate[row.date] || { submissions: 0, accepted: 0, nonAccepted: 0 };
    entry.submissions += 1;
    entry.accepted += 1;
    byDate[row.date] = entry;
  }
  
  return Object.entries(byDate).map(([date, entry]) => ({ date, ...entry }));
}

module.exports = {
  fetchSubmissions,
  getCFAcceptedSubmissions,
  getCFAcceptedActivity,
};
