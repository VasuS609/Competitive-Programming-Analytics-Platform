import type { PlatformId } from "../config/platforms";
import type { ActivityResponse, RequestState, PlatformSyncEvent } from "../contracts";
import { useEffect, useState } from "react";
import { request } from "../api";

export function usePlatformActivity(handle: string, platform: PlatformId, days = 7) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<RequestState<ActivityResponse>>({
    data: null,
    error: null,
    key: "",
  });
  const normalizedHandle = handle?.trim() || "";
  const key = `${platform}:${normalizedHandle}:${days}`;

  useEffect(() => {
    if (!normalizedHandle) return undefined;
    const controller = new AbortController();
    const handleSync = ({ detail }: PlatformSyncEvent) => {
      if (detail?.platform === platform && detail?.handle === normalizedHandle) {
        setRevision((value) => value + 1);
      }
    };
    window.addEventListener("platform-sync", handleSync);

    request<ActivityResponse>(
      `/${platform}/activity/${encodeURIComponent(normalizedHandle)}?days=${days}`,
      {
        signal: controller.signal,
      },
    )
      .then((data) => setState({ data, error: null, key }))
      .catch((error) => {
        if (error.name !== "AbortError") setState({ data: null, error, key });
      });

    return () => {
      controller.abort();
      window.removeEventListener("platform-sync", handleSync);
    };
  }, [key, normalizedHandle, platform, days, revision]);

  return {
    data: state.key === key ? state.data : null,
    error: state.key === key ? state.error : null,
    loading: state.key !== key,
  };
}
