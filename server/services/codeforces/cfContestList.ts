import { fetchJson } from "../../utils/httpClient"

type CodeforcesContest = {
    id : number,
    name : string,
    phase : string,
    startTimeSeconds ?: number,
    durationSeconds: number;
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
};

type ContestProblem = {
    contestId ?: number;
    index : string;
    name : string;
    rating ?: number
}

type ContestProblemResponse = 
    | {
        status : "OK";
        result : {
            problems : ContestProblem[];
        }
    }
    | {
        status : "FAILED";
        comment : string;
    }

export async function fetchContestProblems(constestId : number): Promise<ContestProblem[]>{
    const url = `https://codeforces.com/api/contest.standings?contestId=${constestId}`;

    const data = await fetchJson<ContestProblemResponse>(url);

    if(data.status === "FAILED"){
        throw new Error(data.comment);
    }

    return data.result.problems;
}
