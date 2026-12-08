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
    <article className="content-panel overview-stat">
      <h3>{label}</h3>
      <p className="overview-handle">{handle}</p>
      {loading ? (
        <p role="status">Loading profile…</p>
      ) : error ? (
        <div>
          <p role="alert">{error.message}</p>
          <button className="tab-button" onClick={retry} type="button">Retry</button>
        </div>
      ) : (
        <>
          <strong>{total?.toLocaleString() ?? "Unavailable"}</strong>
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
      <section className="content-panel overview-panel">
        <h3>Activity in the last 3 months</h3>
        {heatmap.loading && <p role="status">Loading activity…</p>}
        {heatmap.error && <p role="alert">{heatmap.error.message}</p>}
        {heatmapFailures.length > 0 && (
          <p role="status">Activity unavailable for {heatmapFailures.map(({ label }) => label).join(", ")}.</p>
        )}
        {heatmap.data && <ActivityHeatmap data={heatmap.data} />}
      </section>
      {(handles.codeforces || handles.leetcode) && (
        <section className="content-panel overview-panel">
          <div className="overview-heading">
            <h3>Daily submissions</h3>
            <label>
              Range{" "}
              <select className="data-select" value={days} onChange={({ target }) => setDays(target.value === "30" ? 30 : 7)}>
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
              </select>
            </label>
          </div>
          {activity.loading && <p role="status">Loading submissions…</p>}
          {activity.error && <p role="alert">{activity.error.message}</p>}
          {submissionFailures.length > 0 && (
            <p role="status">Submissions unavailable for {submissionFailures.map(({ label }) => label).join(", ")}.</p>
          )}
          {submissionSources.length > 0 && (
            <>
              <p>{submissionSources.map(({ label }) => label).join(" + ")}</p>
              <ResponsiveContainer width="100%" height={220} minWidth={0}>
                <BarChart data={activity.data?.daily}>
                  <CartesianGrid stroke="#e5e5ef" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(date: string) => date.slice(5)} fontSize={12} />
                  <YAxis allowDecimals={false} width={38} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="submissions" name="Submissions" fill="#5940d5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </>
          )}
        </section>
      )}
    </section>
  );
}
