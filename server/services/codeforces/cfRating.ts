
import { isRecord } from "../../types";
import { safeDate, safeDay } from "../../utils/dates";
import {fetchJson as typedFetchJson } from "../../utils/httpClient"

type RatingContest = {
  contestId : number, 
  contestName : string,
  ratingUpdateTimeSeconds : number,
  rank : number,
  oldRating : number,
  newRating : number,
  increased ?: boolean
}
type CodeforcesRatingResponse = {
  status: string;
  result: RatingContest[];
};

type FetchJsonOptions = RequestInit & {
  validate?: (value: unknown) => void;
};

export async function fetchRatingHistory(handle: string) {
  const options: FetchJsonOptions = {
    validate(value: unknown) {
      
      if (!isRecord(value) || value.status !== 'OK' || !Array.isArray(value.result)) {

        const comment = isRecord(value) && typeof value.comment === 'string' ? value.comment : undefined;
        throw Object.assign(new Error(comment || 'Codeforces API Error'), { status: 502 });
      
      }

    },
  };

 // Example: Fetching user info
  const body = await typedFetchJson<CodeforcesRatingResponse>(
   `https://codeforces.com/api/user.rating?handle=${encodeURIComponent(handle)}`
   options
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
