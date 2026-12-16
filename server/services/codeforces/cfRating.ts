import { isRecord } from "../../types";
import { safeDate, safeDay } from "../../utils/dates";
import { fetchCFList } from "./cfApi";

type RatingContest = {
  contestId: number;
  contestName: string;
  ratingUpdateTimeSeconds: number;
  rank: number;
  oldRating: number;
  newRating: number;
};

function isRatingContest(value: unknown): value is RatingContest {
  return isRecord(value) && typeof value.contestName === "string" &&
    ["contestId", "ratingUpdateTimeSeconds", "rank", "oldRating", "newRating"]
      .every(key => Number.isSafeInteger(value[key]));
}

export async function fetchRatingHistory(handle: string) {
  const contests = await fetchCFList(
    `user.rating?handle=${encodeURIComponent(handle)}`,
    isRatingContest,
  );

  return contests.map((contest) => ({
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
