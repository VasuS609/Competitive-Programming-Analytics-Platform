import { useEffect, useState } from "react";
import { request } from "../../../api";
import { PLATFORM_IDS, type PlatformId } from "../../../config/platforms";
import type { Handles, RatingPoint } from "../../../contracts";
import type { History, Ratings, Series } from "./history";

type Data = { activity: Series; ratings: Ratings; errors: string[] };

export default function useHistory(handles: Handles, day: string) {
  const [state, setState] = useState<Data>({ activity: {}, ratings: {}, errors: [] });
  const [revision, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load(platform: PlatformId, kind: "activity" | "ratings") {
      const user = encodeURIComponent(handles[platform]);
      const path = kind === "activity" ? `/metrics/history/${platform}/${user}` : `/${platform}/rating/${user}`;
      const key = kind + platform;
      try {
        const data = await request<History | RatingPoint[]>(path, { signal });
        if (!signal.aborted) setState(prev => ({
          ...prev,
          [kind]: { ...prev[kind], [platform]: data },
          errors: prev.errors.filter(error => error !== key),
        }));
      } catch {
        if (!signal.aborted) setState(prev => {
          const remaining = { ...prev[kind] };
          delete remaining[platform];
          return { ...prev, [kind]: remaining, errors: [...new Set([...prev.errors, key])] };
        });
      }
    }

    function refresh() {
      for (const id of PLATFORM_IDS) {
        if (!handles[id]) continue;
        void load(id, "activity");
        if (id !== "github") void load(id, "ratings");
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 300000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [handles, day, revision]);

  return { ...state, retry: () => retry(n => n + 1) };
}
