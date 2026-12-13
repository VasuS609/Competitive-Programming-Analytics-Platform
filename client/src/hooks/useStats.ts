import type { PlatformId } from "../config/platforms";
import type { ProfileStats, RequestState, PlatformSyncEvent } from "../contracts";
import { useEffect, useRef, useState } from "react";
import { API_URL } from "../api";
import { getCachedRequest, invalidateCachedRequest } from "./requestCache";
import { PLATFORM_IDS } from "../config/platforms";

export function useStats(handle: string, platform: PlatformId, journey = false) {
  const [state, setState] = useState<RequestState<ProfileStats>>({
    data: null,
    error: null,
    key: "",
  });
  const [revision, setRevision] = useState(0);
  const requestVersion = useRef(0);

  const normalizedHandle = handle?.trim() || "";
  const requestKey = `${platform}:${normalizedHandle}`;
  const validRequest = Boolean(normalizedHandle && PLATFORM_IDS.includes(platform));
  const query = journey ? "?view=journey" : platform === "codeforces" ? "?view=summary" : "";
  const cacheKey = `${platform}:${normalizedHandle}:${journey ? "journey" : "stats"}`;

  useEffect(() => {
    if (!validRequest) return undefined;

    const handleSync = (event: PlatformSyncEvent) => {
      if (event.detail?.platform !== platform || event.detail?.handle !== normalizedHandle) return;
      invalidateCachedRequest(cacheKey);
      requestVersion.current += 1;

      setRevision((value) => value + 1);
    };
    window.addEventListener("platform-sync", handleSync);

    const request = getCachedRequest<ProfileStats>(
      cacheKey,
      `${API_URL}/${platform}/stats/${encodeURIComponent(normalizedHandle)}${query}`,
      { shouldCache: (data) => Object.values(data.availability || {}).every(Boolean) },
    );
    const requestId = ++requestVersion.current;

    request.promise
      .then((data) => {
        if (requestVersion.current === requestId) {
          setState({ data, error: null, key: requestKey });
        }
      })
      .catch((error) => {
        if (requestVersion.current === requestId && error.name !== "AbortError") {
          setState({ data: null, error, key: requestKey });
        }
      });

    return () => {
      if (requestVersion.current === requestId) requestVersion.current += 1;
      window.removeEventListener("platform-sync", handleSync);
      request.release();
    };
  }, [normalizedHandle, platform, requestKey, validRequest, cacheKey, revision, query]);

  return {
    data: state.key === requestKey ? state.data : null,
    loading: validRequest && state.key !== requestKey,
    error: state.key === requestKey ? state.error : null,

    retry: () => {
      invalidateCachedRequest(cacheKey);
      requestVersion.current += 1;
      setState({ data: null, error: null, key: "" });
      setRevision((value) => value + 1);
    },
  };
}

export default useStats;
