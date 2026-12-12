import { isRecord } from "../types";


function parseSubmission(value : unknown) : number{
  if(value === "undefined") return 7;

  const days = Number(value);

  if(!Number.isInteger(days) || days <= 0) return 7;

  return Math.min(30, days);
}

function parseCounts(value : unknown ) : number{
  if(typeof value === "number") return Number.isFinite(value) ? value : 0;

  if(typeof value !== "string") return 0;

  const normalized = value.trim().replace(/,/g,"").toUpperCase();
  const match = normalized.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/);

  if(!match) return 0;

  const suffix = match[2];
  const multiplier = suffix === "K" ? 1e3 : suffix === "M" ? 1e6 : suffix === "B" ? 1e9 : 1;

  return Math.round(Number(match[1]) * multiplier) || 0;  
}

function normalizeProblem(problem : unknown) {
  const source = isRecord(problem) ? problem : {};
  const tags = source.tags ?? source.topicTags ?? source.topics ?? [];

  let normalizedTags = [];

  if(Array.isArray(tags)){
    
    normalizedTags = tags.map((tag) =>{
      if(typeof tag === "string") return tag;

      if(isRecord(tag) && typeof tag.name === "string") return tag.name;

      return "";
    })
      .filter(Boolean)

  }
  else{
  
    normalizedTags = String(tags)
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    }

  const difficulty =
    typeof source.difficulty === "string" && source.difficulty.trim()
      ? source.difficulty.trim()
      : null;

  const rawRating = source.rating === null || source.rating === "" ? null : Number(source.rating);
  const rating = Number.isFinite(rawRating) ? rawRating : null;

  return {
    difficulty,
    rating,
    tags: normalizedTags,
  };
  
}

function buildProblemByBreakdown(
  problems : Array<{difficulty: string | null; rating : number | null; tags : string[]}>
){
  const breakdown: {
    byDifficulty : Record<string, number>;
    byRating :Record<string, number>,
    byTags : Record<string, number>
  } = {byDifficulty : {}, byRating: {}, byTags: {}}

  for(const problem of problems){
    
    if(problem.difficulty){
      breakdown.byDifficulty[problem.difficulty] = 
        (breakdown.byDifficulty[problem.difficulty] || 0 )+ 1;
    }

    if(problem.rating){
      breakdown.byRating[problem.rating] = 
        (breakdown.byRating[problem.rating] || 0) + 1;
    }

    for(const tag of problem.tags){
      breakdown.byTags[tag] = (breakdown.byTags[tag] || 0 + 1); 
    }
  }

  return breakdown;
}


function normailzeStats(platform : string, data : unknown, handle : string){
  
  const source = isRecord(data) ? data : {};

  const solved = parseCounts(source.problemSolved ?? source.totalSolved);
  const ratingValue = source.rating ?? source.currentRating;
  const ratingNumber= ratingValue === null || ratingValue === "" ? null : Number(ratingValue);
  const rating = Number.isFinite(ratingNumber) ? ratingNumber : null;
  const currentRatingValue = source.currentRating ?? rating;
  const currentRatingNumber = (currentRatingValue == null || currentRatingValue == "" ? null : Number(currentRatingValue));

  const problems = Array.isArray(source.problem) ? source.problem.map(normalizeProblem) : [];
  const breakdown = buildProblemByBreakdown(problems);

  return{
    ...source,

    platform,
    username : source.name || source.username || source.handle || handle,
    handle : source.handle || source.username || source.name || handle,
    rank : source.rank || source.globleRank || null,
    solved,
    ratingValue,
    ratingNumber,
    rating,
    currentRatingNumber : Number.isFinite(currentRatingNumber) ? currentRatingNumber : null,
    currentRatingValue,
    problems,
    breakdown
  }
}