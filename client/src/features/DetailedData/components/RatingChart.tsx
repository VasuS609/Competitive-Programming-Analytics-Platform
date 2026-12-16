"use client";

import { grid, axis, activeDot, cursor } from "../../../components/chartStyle";
import ChartContainer from "../../../components/ChartContainer";
import CustomTooltip from "../../../components/CustomTooltip";
import EmptyState from "../../../components/EmptyState";
import TrendBadge from "../../../components/TrendBadge";
import type { PlatformSyncEvent, ProfilePanelProps, RatingPoint } from "../../../contracts";
import { useEffect, useId, useState } from "react";
import {
  CartesianGrid,
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { request } from "../../../api";

function RatingChart({ handle, platform, title }: ProfilePanelProps) {
  const [state, setState] = useState<{ data: RatingPoint[]; error: Error | null; key: string }>({
    data: [],
    error: null,
    key: "",
  });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const handleSync = (event: PlatformSyncEvent) => {
      if (event.detail?.platform !== platform || event.detail?.handle !== (handle || "").trim())
        return;
      setRevision((value) => value + 1);
    };

    window.addEventListener("platform-sync", handleSync);
    return () => window.removeEventListener("platform-sync", handleSync);
  }, [handle, platform]);

  const requestKey = `${platform}:${handle || ""}`;
  const validRequest = Boolean(handle && platform);

  useEffect(() => {
    if (!validRequest) {
      return undefined;
    }

    const controller = new AbortController();

    request<RatingPoint[]>(`/${platform}/rating/${encodeURIComponent(handle.trim())}`, {
      signal: controller.signal,
    })
      .then((data) =>
        setState({ data: Array.isArray(data) ? data : [], error: null, key: requestKey }),
      )
      .catch((error) => {
        if (error.name !== "AbortError") setState({ data: [], error, key: requestKey });
      });

    return () => controller.abort();
  }, [handle, platform, requestKey, validRequest, revision]);

  const loading = validRequest && state.key !== requestKey;
  const data = state.key === requestKey ? state.data : [];
  const error = state.key === requestKey ? state.error : null;

  const gradientId = useId();
  const points = data.map(({ date, rating }, index) => ({
    date,
    rating,
    delta: index ? rating - data[index - 1].rating : undefined,
  }));
  const lastChange = points.at(-1)?.delta;
  const color = "var(--" + platform + ")";

  return (
    <ChartContainer
      title={title + " rating history"}
      subtitle="Rating after each contest"
      actions={lastChange != null && <TrendBadge delta={lastChange} label="last contest" />}
      loading={loading}
      emptyState={error ? (
        <p role="alert" className="text-sm text-rose-800">
          Could not load {title} rating: {error.message}
        </p>
      ) : !points.length ? (
        <EmptyState
          message="Your rating history will appear here after a rated contest."
          href={platform === "codeforces" ? "https://codeforces.com/contests" : "https://leetcode.com/contest/"}
          action="Browse contests"
        />
      ) : null}
    >
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={points} margin={{ top: 10, right: 14, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid {...grid} />
          <XAxis {...axis} dataKey="date" tickMargin={10} minTickGap={24} />
          <YAxis {...axis} width={44} domain={["auto", "auto"]} allowDecimals={false} />
          <Tooltip
            isAnimationActive={false}
            cursor={cursor}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload;
              return active && point ? (
                <CustomTooltip label={point.date} name="Rating" value={point.rating} delta={point.delta} />
              ) : null;
            }}
          />
          <Area
            type="monotone"
            dataKey="rating"
            stroke={color}
            strokeWidth={2.5}
            fillOpacity={1}
            fill={"url(#" + gradientId + ")"}
            dot={points.length === 1 ? { r: 4 } : false}
            activeDot={activeDot}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

export default RatingChart;
