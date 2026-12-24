import { errorDetails } from "../../types";
const { Credential, LeetCode, fetcher } = require("leetcode-query");
import { fetchUpstream, DEFAULT_TIMEOUT_MS } from "../../utils/httpClient";

type LCClient = {

  user: (handle: string) => Promise<unknown>;
  user_contest_info: (handle: string) => Promise<unknown>;
  graphql: (query: { query: string; variables: Record<string, unknown> }) => Promise<unknown>;

};

let clientPromise: Promise<LCClient> | undefined;

function getLCClient(): Promise<LCClient> {

  if (!clientPromise) {

    fetcher.set(async (url: string, options: RequestInit) => {
      const response = await fetchUpstream(

        url,
        { ...options, signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS) },
        { retry: true },

      );

      if (response.status === 403 && options?.method === "POST") {

        await response.body?.cancel();

        throw Object.assign(new Error("LeetCode rejected its session"), {
          code: "LEETCODE_SESSION",
          status: 502,
        });
      }
      return response;
    });

    const credential = new Credential();
    
    clientPromise = credential
      .init()
      .then(() => new LeetCode(credential) as LCClient)
      .catch((error: unknown) => {
        clientPromise = undefined;
        throw error;
      });
  }

  const pending = clientPromise;
  if (!pending) throw new Error("Unable to initialize the LeetCode client");
  return pending;
}

export async function withLCClient<T>(load: (client: LCClient) => Promise<T>): Promise<T> {
  const pending = getLCClient();

  try {
    return await load(await pending);
  } catch (error) {

    if (errorDetails(error).code !== "LEETCODE_SESSION") throw error;
    if (clientPromise === pending) clientPromise = undefined;
    return load(await getLCClient());

  }
}
