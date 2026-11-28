import { useEffect, useRef, useState } from "react";
import { API_URL } from "../api";
import { getCachedRequest, invalidateCachedRequest } from "./requestCache";
import { PLATFORM_IDS } from "../config/platforms";

export function useStats(handle, platform) {
  const [state, setState] = useState({ data: null, error: null, key: "" });
  const [revision, setRevision] = useState(0);
  const requestVersion = useRef(0);

  const normalizedHandle = handle?.trim() || "";
  const requestKey = `${platform}:${normalizedHandle}`;
  const validRequest = Boolean(normalizedHandle && PLATFORM_IDS.includes(platform));
  const cacheKey = `${platform}:${normalizedHandle}:stats`;

  useEffect(() => {
    if (!validRequest) return undefined;

    const handleSync = (event) => {
      if (event.detail?.platform !== platform || event.detail?.handle !== normalizedHandle) return;
      invalidateCachedRequest(cacheKey);
      requestVersion.current += 1;

      const syncedData = event.detail.data;
      if (platform === "github" || !Array.isArray(syncedData?.problems)) {
        setState({ data: null, error: null, key: "" });
        setRevision((value) => value + 1);
        return;
      }

      setState((current) => {
        const currentData = current.key === requestKey ? current.data || {} : {};
        const data = {
          ...currentData,
          platform,
          handle: syncedData.handle || normalizedHandle,
          problems: syncedData.problems,
        };
        const totalSolved = syncedData.totalSolved ?? syncedData.problemSolved;

        if (platform !== "github" && totalSolved != null) {
          data.solved = totalSolved;
          data.problemSolved = totalSolved;
          data.totalSolved = totalSolved;
        }

        return { data, error: null, key: requestKey };
      });
    };
    window.addEventListener("platform-sync", handleSync);

    const request = getCachedRequest(
      cacheKey,
      `${API_URL}/${platform}/stats/${encodeURIComponent(normalizedHandle)}`,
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
    
  }, [normalizedHandle, platform, requestKey, validRequest, cacheKey, revision]);

  return {

    data: state.key === requestKey ? state.data : null,
    loading: validRequest && state.key !== requestKey,
    error: state.key === requestKey ? state.error : null,
    
    invalidate: () => invalidateCachedRequest(cacheKey),
  };
}

export default useStats;
