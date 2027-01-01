import { fetchJson } from "../../utils/httpClient"
import { createTtlCache } from "../../utils/ttlCache";

type CodeforcesContest = {
    id : number,
    name : string,
    phase : string,
    startTimeSeconds ?: number,
    durationSeconds?: number;
}

type CodeforcesResponse = | {
    status: "OK",
    result: CodeforcesContest[]
}
 | {
    status: "FAILED",
    comment: string
 }


export async function fetchCFContestList() : Promise<CodeforcesContest[]> {

    const cache = createTtlCache<CodeforcesContest[]>({
        ttlMs : 60 * 60 * 1000, //12 hrs
        maxEntries : 1000,
        shouldCache : (data) => data.length > 0
    })


    return cache.get("contest",async () => {
        const url = `https://codeforces.com/api/contest.list?gym=false`
    
        const response = await fetch(url);
        
        if(!response.ok){
            throw new Error("Failed to fetch");
        }

        const data: CodeforcesResponse = await response.json();

        if(data.status !== "OK"){
            throw new Error(data.comment);
        }

        return data.result.filter((it) => it.phase === "FINISHED"); 
    })
  
};

type ContestProblem = {
    contestId ?: number;
    index : string;
    name : string;
    rating ?: number;
    tags ?: string[];
}

type ContestDetails = {
    contest: CodeforcesContest;
    problems: ContestProblem[];
};

type ContestProblemResponse = 
    | {
        status : "OK";
        result : ContestDetails;
    }
    | {
        status : "FAILED";
        comment : string;
    }

const contestDetailsCache = createTtlCache<ContestDetails>({
    ttlMs : 12 * 60 * 60 * 1000,
    maxEntries : 1000,
    shouldCache : (data) => data.problems.length > 0
});

export async function fetchContestDetails(contestId: number) {
    return contestDetailsCache.get(String(contestId), async () => {
        const url = `https://codeforces.com/api/contest.standings?contestId=${contestId}`;
        const data = await fetchJson<ContestProblemResponse>(url);
        if (data.status === "FAILED") throw new Error(data.comment);
        return data.result;
    });
}

export async function fetchContestProblems(contestId: number): Promise<ContestProblem[]> {
    return (await fetchContestDetails(contestId)).problems;
}
