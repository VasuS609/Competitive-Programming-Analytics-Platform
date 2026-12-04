import type { RefreshOptions } from "../../utils/ttlCache";
import { createTtlCache } from "../../utils/ttlCache";
import { fetchJson } from "../../utils/httpClient";
import type { CodeforcesSubmission } from "../../types";
import { isCodeforcesSubmission, isRecord } from "../../types";
const { getLastNDates, safeDay, safeDate } = require("../../utils/dates");

const { handleKey } = require("../../utils/helpers");
const cache = createTtlCache<CodeforcesSubmission[]>();
const PAGE_SIZE = 1000;

function fetchSubmissions(
  handle: string,
  options?: RefreshOptions,
): Promise<CodeforcesSubmission[]> {
  return cache.get(
    handleKey(handle),
    async (previous: CodeforcesSubmission[] = []) => {
      const previousIds = new Set(previous.map(({ id }) => id).filter((id) => id != null));
      const seen = new Set();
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
        let overlaps = false;
        for (const row of body.result) {
          if (row.id != null) {
            if (seen.has(row.id)) continue;
            seen.add(row.id);
            overlaps ||= previousIds.has(row.id);
          }
          submissions.push(row);
        }
        if (body.result.length < PAGE_SIZE || overlaps) break;
        if (submissions.length === start) {
          throw Object.assign(new Error("Codeforces did not advance submission pagination"), {
            status: 502,
          });
        }
      }
      if (
        previousIds.size &&
        submissions.some(({ id }) => id !== undefined && previousIds.has(id))
      ) {
        submissions.push(...previous.filter(({ id }) => id != null && !seen.has(id)));
      }
      return submissions;
    },
    options,
  );
}

function toSubmission(submission: CodeforcesSubmission) {
  const problem = submission.problem || {};
  return {
    id: submission.id,

    date: safeDay(submission.creationTimeSeconds ?? Number.NaN),
    time: safeDate(submission.creationTimeSeconds ?? Number.NaN),

    contestId: problem.contestId ?? null,
    index: problem.index ?? null,
    questionName: problem.name || "Unknown problem",
    rating: problem.rating ?? null,
    tags: problem.tags || [],
    verdict: submission.verdict,
    programmingLanguage: submission.programmingLanguage || null,
    problemUrl: problem.contestId
      ? `https://codeforces.com/${problem.contestId >= 100000 ? "gym" : "contest"}/${problem.contestId}/problem/${problem.index}`
      : null,
  };
}

async function getCFAcceptedSubmissions(handle: string, days = 7, opts: RefreshOptions = {}) {
  const dates = new Set(getLastNDates(days));
  return (await fetchSubmissions(handle, opts))
    .filter(
      (submission) =>
        submission.verdict === "OK" &&
        submission.problem &&
        Boolean(
          safeDay(submission.creationTimeSeconds ?? Number.NaN) &&
            dates.has(safeDay(submission.creationTimeSeconds ?? Number.NaN)!),
        ),
    )
    .map(toSubmission);
}

async function getCFAcceptedActivity(handle: string, days = 7, opts: RefreshOptions = {}) {
  const rows = await getCFAcceptedSubmissions(handle, days, opts);
  const byDate: Record<string, { submissions: number; accepted: number; nonAccepted: number }> = {};
  for (const row of rows) {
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
