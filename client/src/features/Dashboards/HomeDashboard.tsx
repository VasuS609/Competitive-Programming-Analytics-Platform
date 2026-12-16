"use client";

import { CountUp } from "../../components/KpiCard";
import ChartCard from "../../components/ChartContainer";
import { ChartTooltip } from "../../components/CustomTooltip";
import { axis, grid, cursor } from "../../components/chartStyle";
import { Skeleton } from "../../components/PageHeader";
import SegmentedControl from "../../components/SegmentedControl";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ActivityHeatmap from "../../components/ActivityHeatmap";
import { SUPPORTED_PLATFORMS, type PlatformId } from "../../config/platforms";
import type { Handles } from "../../contracts";
import { useProfile } from "../../context/useProfile";
import useHeatmap from "../../hooks/useHeatmap";
import useStats from "../../hooks/useStats";
import { useTotalAccepted } from "../../hooks/useTotalAccepted";

function ProfileSummary({ handle, platform, label }: { handle: string; platform: PlatformId; label: string }) {
  const { data, loading, error, retry } = useStats(handle, platform);
  const isGitHub = platform === "github";
  const total = isGitHub ? data?.totalPushes : (data?.problemSolved ?? data?.totalSolved);
  const rating = data?.rating ?? data?.currentRating;

  return (
    <article className="analytics-card overview-stat">
      <h3><i className="size-2 rounded-full" style={{ background: "var(--" + platform + ")" }} />{label}</h3>
      <p className="overview-handle">{handle}</p>
      {loading ? (
        <Skeleton height={94} label="Loading profile" />
      ) : error ? (
        <div>
          <p role="alert">{error.message}</p>
          <button className="tab-button" onClick={retry} type="button">Retry</button>
        </div>
      ) : (
        <>
          <strong>{total != null ? <CountUp value={total} /> : "Unavailable"}</strong>
          <p>{isGitHub ? "Public pushes in the last 30 days" : "Problems solved"}</p>
          {rating != null && <p>Contest rating {Math.round(rating).toLocaleString()}</p>}
        </>
      )}
    </article>
  );
}

export default function HomeDashboard({ handles }: { handles: Handles }) {
  const { days, setDays } = useProfile();
  const heatmap = useHeatmap(handles, 3);
  const activity = useTotalAccepted(handles, days);
  const submissionSources = SUPPORTED_PLATFORMS.filter(({ id }) => activity.data?.platformStatus?.[id]?.ok);
  const submissionFailures = SUPPORTED_PLATFORMS.filter(({ id }) => activity.data?.platformStatus?.[id]?.ok === false);
  const heatmapFailures = SUPPORTED_PLATFORMS.filter(({ id }) => heatmap.data?.errors?.[id]);

  return (
    <section className="home-overview" aria-labelledby="overview-title">
      <div className="overview-heading">
        <h2 id="overview-title">Your overview</h2>
        <Link className="text-link" href="/detailed">View platform details →</Link>
      </div>
      <div className="overview-stats">
        {SUPPORTED_PLATFORMS.filter(({ id }) => handles[id]).map(({ id, label }) => (
          <ProfileSummary key={id} handle={handles[id]} platform={id} label={label} />
        ))}
      </div>
      <div className="panel-grid">
        <section className="analytics-card p-5">
          <h3 className="font-semibold">Activity in the last 3 months</h3>
          {heatmap.loading && <Skeleton height={290} label="Loading activity" />}
          {heatmap.error && <p role="alert">{heatmap.error.message}</p>}
          {heatmapFailures.length > 0 && (
            <p role="status">Activity unavailable for {heatmapFailures.map(({ label }) => label).join(", ")}.</p>
          )}
          {heatmap.data && <ActivityHeatmap data={heatmap.data} />}
        </section>
        {(handles.codeforces || handles.leetcode) && (
          <ChartCard title="Daily submissions" loading={activity.loading}
            subtitle={submissionSources.map(({ label }) => label).join(" + ") || "Submissions across connected profiles"}
            actions={<SegmentedControl<7 | 30> label="Submission range" value={days}
              options={[{ label: "7D", value: 7 }, { label: "30D", value: 30 }]} onChange={setDays} />}
            emptyState={!activity.loading && !activity.error && !submissionSources.length && !submissionFailures.length
              ? <p>No submission history available.</p> : null}>
            {activity.error && <p role="alert">{activity.error.message}</p>}
            {submissionFailures.length > 0 && (
              <p role="status">Submissions unavailable for {submissionFailures.map(({ label }) => label).join(", ")}.</p>
            )}
            {submissionSources.length > 0 && (
                <ResponsiveContainer width="100%" height={220} minWidth={0}>
                  <BarChart data={activity.data?.daily}>
                    <CartesianGrid {...grid} />
                    <XAxis {...axis} dataKey="date" tickFormatter={(date: string) => date.slice(5)} />
                    <YAxis {...axis} allowDecimals={false} width={38} />
                    <Tooltip content={<ChartTooltip />} cursor={cursor} isAnimationActive={false} />
                    <Bar dataKey="submissions" name="Submissions" isAnimationActive={false} maxBarSize={38} fill={submissionSources.length === 1 ? submissionSources[0].color : "#64748b"} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
            )}
          </ChartCard>
        )}
      </div>
    </section>
  );
}
