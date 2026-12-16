import { setTimeout as delay } from "node:timers/promises";
import { errorDetails, FetchJsonOptions } from "../types";

const retryWindows = new Map<string, number>();

const CODEFORCES_ORIGIN = "https://codeforces.com";
const CODEFORCES_INTERVAL_MS = 2000;
const DEFAULT_TIMEOUT_MS = 5000;

let nextCodeforcesCall = 0;


async function retryDelay(response: Response) {

    const header = response.headers.get("retry-after");

    if (header !== null) {

        const seconds = Number(header);

        const milliseconds = Number.isFinite(seconds)
            ? seconds * 1000
            : Date.parse(header) - Date.now();

        if (Number.isFinite(milliseconds)) {
            return Math.max(0, milliseconds);
        }
    }

    if (response.headers.get("x-ratelimit-remaining") === "0") {

        const reset = Number(
            response.headers.get("x-ratelimit-reset")
        );

        if (reset > 0) {
            return Math.max(0, reset * 1000 - Date.now());
        }
    }

    return 1000;
}


export async function fetchUpstream(

    url: string,
    options: RequestInit,
    { retry = false } = {}

): Promise<Response> {

    const endpoint = new URL(url);

    const budget = endpoint.origin +
        (endpoint.pathname === "/graphql" ? "/graphql" : "");

    for (let attempts = 0; ; attempts++) {

        const availableAt = retryWindows.get(budget);
        const remaining = (availableAt || 0) - Date.now();
        if (remaining > 0) {
            if (!retry || remaining > 1500 || attempts > 1) {
                throw Object.assign(
                    new Error("Upstream rate limit reached"),
                    {
                        status: 429,
                        retryAfter: Math.ceil(remaining / 1000)
                    }
                );
            }

            await delay(remaining, undefined, {
                signal: options.signal ?? undefined
            });
            const extendedWait =
                (retryWindows.get(budget) || 0) - Date.now();

            if (extendedWait > 0) {

                throw Object.assign(
                    new Error("Upstream rate limit reached"),
                    {
                        status: 429,
                        retryAfter: Math.ceil(extendedWait / 1000)
                    }
                );
            }
        }

        retryWindows.delete(budget);

        let response: Response;

        try {
            if (endpoint.origin === CODEFORCES_ORIGIN) {
                while (nextCodeforcesCall > Date.now()) {
                    const wait = nextCodeforcesCall - Date.now();
                    await delay(Math.max(0, wait), undefined, {
                        signal: options.signal ?? undefined
                    });
                }

                options.signal?.throwIfAborted();
                nextCodeforcesCall =
                    Date.now() + CODEFORCES_INTERVAL_MS;
            }

            response = await fetch(url, options);

        }
        catch (e) {

            const err = errorDetails(e);
            if (!retry ||attempts >= 2 ||err.status ||options.signal?.aborted) {
                throw e;
            }
            await delay(
                100 * (attempts + 1) + Math.random() * 100,
                undefined,
                { signal: options.signal ?? undefined }
            );

            continue;
        }

        const limited = response.status === 429 ||
        (
                response.status === 403 &&
                (
                    response.headers.has("retry-after") ||
                    response.headers.get("x-ratelimit-remaining") === "0"
                )
            );

        if (limited) {
            const wait =  Math.max(100, await retryDelay(response));

             retryWindows.set(
                budget,
                Math.max(
                    Date.now() + wait,
                    retryWindows.get(budget) || 0
                )
            );

            await response.body?.cancel();

            if (retry && attempts < 2 && wait <= 1500) {
                continue;
            }

            throw Object.assign(
                new Error("Upstream rate limit reached"),
                {
                    status: 429,
                    retryAfter: Math.ceil(wait / 1000)
                }
            );
        }

        if (!retry ||attempts >= 2 ||![500, 502, 503, 504].includes(response.status)) {
            return response;
        }

        await response.body?.cancel();

        const wait = response.headers.has("retry-after")
            ? retryDelay(response)
            : 100 * (attempts + 1) + Math.random() * 100;

        if (await wait > 1500) {

            throw Object.assign(
                new Error("Upstream service is temporarily unavailable"),
                {
                    status: 503,
                    retryAfter: Math.ceil(await wait / 1000)
                }
            );
        }

        await delay(await wait, undefined, {
            signal: options.signal ?? undefined
        });

    }
}


export async function fetchJson<T>(
    url: string,
    options: FetchJsonOptions<T>
) : Promise<T> {

    const { //this is the expected body of response
        timeoutMs = DEFAULT_TIMEOUT_MS,
        retry = false,
        validate,
        ...requestOptions
    } = options;

    const controller = new AbortController();

    const signal = requestOptions.signal 
        ? AbortSignal.any([
            requestOptions.signal,
            controller.signal
        ]) 
        : controller.signal;

    const timer = setTimeout(() => {
        controller.abort();
    }, (timeoutMs));

    try{
        const response = await fetchUpstream(
            url, 
            {
                ...requestOptions,
                signal
            },
            {retry}
        )

        if(!response.ok){
            throw new Error(`HTTP Request Failed ${response.status}`);
        }

        const body : unknown = await response.json();

        if(!validate(body)){
            throw new Error(`Invalid API Response`)
        }

        return body;
    }
    finally{
        clearTimeout(timer);
    }

}