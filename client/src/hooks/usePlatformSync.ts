import type { PlatformId } from "../config/platforms";
import type { SyncResult, PlatformSyncEvent } from "../contracts";
import { useState } from "react";
import { syncPlatform as requestPlatformSync } from "../api";
import { invalidateCachedRequest, invalidateCachedRequestsByPrefix } from "./requestCache";

export function usePlatformSync(platform: PlatformId, handle: string) {
  const [state, setState] = useState<{
    data: SyncResult | null;
    error: Error | null;
    loading: boolean;
  }>({ data: null, error: null, loading: false });

  async function sync() {
    const normalizedHandle = handle?.trim() || "";
    if (!platform || !normalizedHandle) return null;

    setState({ data: null, error: null, loading: true });
    try {
      const data = await requestPlatformSync(platform, normalizedHandle);

      invalidateCachedRequest(`${platform}:${normalizedHandle}:stats`);
      invalidateCachedRequestsByPrefix("heatmap:");
      invalidateCachedRequestsByPrefix("progress:");
      invalidateCachedRequestsByPrefix(`${platform}:${normalizedHandle}:`);

      window.dispatchEvent(
        new CustomEvent<PlatformSyncEvent["detail"]>("platform-sync", {
          detail: { platform, handle: normalizedHandle, data },
        }),
      );

      setState({ data, error: null, loading: false });
      return data;
    } catch (error) {
      setState({
        data: null,
        error: error instanceof Error ? error : new Error(String(error)),
        loading: false,
      });
      return null;
    }
  }

  return { ...state, sync };
}
