import { setTimeout as delay } from "node:timers/promises";
import { errorDetails } from "../types";

const retryWindows = new Map<string, number>();

const CODEFORCES_ORIGIN = "https://codeforces.com";
const CODEFORCES_INTERVAL_MS = 2000;

let nextCodeforcesCall = 0;


function retryDelay(response: Response) {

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
    { retry = false }: { retry?: boolean } = {}
): Promise<Response> {

    const endpoint = new URL(url);

    const budget = endpoint.origin +
        (endpoint.pathname === "/graphql" ? "/graphql" : "");

    for (let attempts = 0; ; attempts++) {

        // 1. Check all existing restrictions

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

            // Check if another request extended the restriction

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


        // 2. Maintain a 2-second gap for Codeforces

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


            // 3. Make the actual API call

            response = await fetch(url, options);

        }


        // 4. Handle network errors

        catch (e) {

            const err = errorDetails(e);

            if (
                !retry ||
                attempts >= 2 ||
                err.status ||
                options.signal?.aborted
            ) {
                throw e;
            }

            await delay(
                100 * (attempts + 1) + Math.random() * 100,
                undefined,
                { signal: options.signal ?? undefined }
            );

            continue;
        }


        // 5. Check if the API has rate-limited us

        const limited =
            response.status === 429 ||
            (
                response.status === 403 &&
                (
                    response.headers.has("retry-after") ||
                    response.headers.get("x-ratelimit-remaining") === "0"
                )
            );

        if (limited) {

            const wait = Math.max(100, retryDelay(response));

            // Save when we can call this API again

            retryWindows.set(
                budget,
                Math.max(
                    Date.now() + wait,
                    retryWindows.get(budget) || 0
                )
            );

            await response.body?.cancel();

            // Retry if the waiting time is short enough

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


        // 6. Return response if no retry is needed

        if (
            !retry ||
            attempts >= 2 ||
            ![500, 502, 503, 504].includes(response.status)
        ) {
            return response;
        }


        // 7. Otherwise, retry the temporary server failure

        await response.body?.cancel();

        const wait = response.headers.has("retry-after")
            ? retryDelay(response)
            : 100 * (attempts + 1) + Math.random() * 100;

        if (wait > 1500) {

            throw Object.assign(
                new Error("Upstream service is temporarily unavailable"),
                {
                    status: 503,
                    retryAfter: Math.ceil(wait / 1000)
                }
            );
        }

        await delay(wait, undefined, {
            signal: options.signal ?? undefined
        });

        // Loop automatically starts again
    }
}