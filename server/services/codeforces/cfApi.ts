import { isRecord } from "../../types";
import { fetchJson } from "../../utils/httpClient";

export async function fetchCFList<T>(path: string, valid: (row: unknown) => row is T): Promise<T[]> {
  const body = await fetchJson(`https://codeforces.com/api/${path}`);
 
  if (!isRecord(body) || body.status !== "OK" || !Array.isArray(body.result) ||
      !body.result.every(valid)) {
    const comment = isRecord(body) && typeof body.comment === "string" ? body.comment : null;
    throw Object.assign(new Error(comment || "Invalid Codeforces response"), { status: 502 });
  }
  return body.result;
}
