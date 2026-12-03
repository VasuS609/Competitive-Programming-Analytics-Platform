const { fetchJson } = require("../../utils/httpClient");
const {safeDate, safeDay} = require("../../utils/dates");
import { isRecord } from "../../types";
import { fetchJson as typedFetchJson } from "../../utils/httpClient";

type RatingContest = {
  contestId: number;
  contestName: string;
  ratingUpdateTimeSeconds: number;
  rank: number;
  oldRating: number;
  newRating: number;
};

async function fetchRatingHistory(handle: string) {

  const body = await typedFetchJson<{ status: string; result: RatingContest[] }>(
    `https://codeforces.com/api/user.rating?handle=${encodeURIComponent(handle)}`,
    {
      validate(value) {
        if (!isRecord(value) || value.status !== "OK" || !Array.isArray(value.result)) {
          const comment = isRecord(value) && typeof value.comment === "string" ? value.comment : undefined;
          throw Object.assign(new Error(comment || "Codeforces API Error"), { status: 502 });
        }
      },
    },

  );

  return body.result.map((contest: RatingContest) => ({
    contestId: contest.contestId,
    contestName: contest.contestName,
    
    date: safeDay(contest.ratingUpdateTimeSeconds),
    time: safeDate(contest.ratingUpdateTimeSeconds),
    
    rank: contest.rank,
    oldRating: contest.oldRating,
    newRating: contest.newRating,
    rating: contest.newRating,
    ratingChange: contest.newRating - contest.oldRating,
  }));
}

module.exports = { fetchRatingHistory };
