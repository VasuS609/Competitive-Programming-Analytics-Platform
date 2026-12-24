import { isRecord } from "../../types";
import { fetchJson } from "../../utils/httpClient";
import { withLCClient } from "./lcClient";

type Question = { title: string; titleSlug: string; accepted?: boolean };
type ContestDetails = { questions: Question[]; duration?: number };

type Standing = {
  contest?: { duration?: number };
  total_rank: { username: string }[];
  submissions: Record<string, unknown>[];
  questions: { question_id: number; title: string; title_slug: string }[];
};

async function standings(slug: string, handle: string, rank: number): Promise<ContestDetails | null> {
  const page = Math.ceil(rank / 25);

  if (!Number.isSafeInteger(page) || page < 1) return null;

  const data = await fetchJson<Standing>(
    `https://leetcode.com/contest/api/ranking/${slug}/?pagination=${page}&region=global`,
  );
  
  if (!Array.isArray(data?.questions) || !data.questions.length) return null;

  // Rank alone cannot identify a participant after standings are revised.
  const position = data.total_rank?.findIndex(user => user?.username?.toLowerCase() === handle.toLowerCase());
  const answers = position >= 0 ? data.submissions?.[position] : undefined;
  return {
    duration: data.contest?.duration,
    questions: data.questions.map(q => ({
      title: q.title,
      titleSlug: q.title_slug,
      accepted: answers ? !!answers[q.question_id] : undefined,
    })),
  };
}

async function publicQuestions(slug: string): Promise<ContestDetails | null> {
  const response = await withLCClient(client => client.graphql({
    query: `query ContestQuestions($slug: String!) {
      contest(titleSlug: $slug) {
        duration
        questions { title titleSlug }
      }
    }`,
    variables: { slug },
  }));
  const contest = isRecord(response) && isRecord(response.data) ? response.data.contest : null;
  if (!isRecord(contest) || !Array.isArray(contest.questions)) return null;
  return {
    duration: typeof contest.duration === "number" ? contest.duration : undefined,
    questions: contest.questions.map(({ title, titleSlug }) => ({ title, titleSlug })),
  };
}

export async function contestQuestions(slug: string, handle: string, rank: number) {

  const details = await standings(slug, handle, rank).catch(() => null)
    ?? await publicQuestions(slug).catch(() => null);
    
  if (!details?.questions.length || !details.questions.every(q =>
    typeof q.title === "string" && typeof q.titleSlug === "string" && /^[a-z0-9-]+$/.test(q.titleSlug)
  )) return null;
  
  return details;
}
