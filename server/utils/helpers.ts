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
  
}