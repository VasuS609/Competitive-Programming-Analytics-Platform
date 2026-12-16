"use client";

import SegmentedControl from "../../components/SegmentedControl";
import { Chip } from "../../components/PageHeader";
import StatTile, { KpiGrid } from "../../components/KpiCard";
import type { ProfilePanelProps } from "../../contracts";
import ProblemTable from "./components/ProblemTable";
import useStats from "../../hooks/useStats";
import SubmissionCalendar from "./components/SubmissionCalendar";
import RatingChart from "./components/RatingChart";
import { usePlatformSync } from "../../hooks/usePlatformSync";
import { useState } from "react";

const activityRanges = [
  { value: 7, label: "7D" }, { value: 30, label: "30D" },
  { value: 183, label: "6M" }, { value: 365, label: "1Y" },
];

function DetailedDashboard({ handle, title, platform }: ProfilePanelProps) {
  const [days, setDays] = useState(7);
  const { data, loading, error, retry } = useStats(handle, platform);

  const {
    sync,
    data: syncData,
    loading: syncing,
    error: syncError,
  } = usePlatformSync(platform, handle);

  const displayName = data?.username || data?.name || data?.handle || handle;

  const placeholderCount = platform === "codeforces" ? 3 : platform === "github" ? 4 : 6;
  const details = !data
    ? []
    : platform === "github"
      ? [
          ["Public pushes (30d)", data.totalPushes ?? 0],
          ["Repositories", data.publicRepos ?? data.repositories?.length ?? 0],
          [
            "Repositories with stars",
            data.repositories?.filter((repo) => (repo.stars ?? 0) > 0).length ?? "Unavailable",
          ],
          [
            "Stars across repositories",
            data.repositories?.reduce((sum, repo) => sum + (repo.stars ?? 0), 0) ?? "Unavailable",
          ],
        ]
      : platform === "codeforces"
        ? [
            ["Solved", data.problemSolved ?? data.totalSolved ?? "Unavailable"],
            ["Rating", data.rating ?? data.currentRating ?? "Unavailable"],
            ["Rank", data.rank ?? data.globalRank ?? "Unavailable"],
          ]
        : [
            ["Solved", data.problemSolved ?? data.totalSolved ?? "Unavailable"],
            [
              "Rating",
              (data.rating ?? data.currentRating) == null
                ? "Unavailable"
                : Math.round(Number(data.rating ?? data.currentRating)),
            ],

            ["Rank", data.rank ?? data.globalRank ?? "Unavailable"],
            ["Easy", data.easySolved ?? "Unavailable"],
            ["Medium", data.mediumSolved ?? "Unavailable"],
            ["Hard", data.hardSolved ?? "Unavailable"],
          ];

  return (
    <section className="dashboard-stack">
      <div className="detail-heading">
        <h2>{displayName}</h2>
        <Chip><i className="size-2 rounded-full" style={{ background: "var(--" + platform + ")" }} />{title}</Chip>
        <SegmentedControl label="Activity range" options={activityRanges} value={days} onChange={setDays} />

        {process.env.NODE_ENV === "development" && (
          <button type="button" onClick={sync} disabled={syncing} className="tab-button">
            {syncing ? "Refreshing…" : "Refresh profile"}
          </button>
        )}
      </div>

      {syncError && <p className="text-sm text-red-600">Sync failed: {syncError.message}</p>}
      {syncData && (
        <p className="text-sm text-ink/60">
          {platform === "github"
            ? `Updated ${syncData.syncedCount} repositories.`
            : syncData.totalSolved == null
              ? "Profile refreshed. Solved total unavailable."
              : `Profile refreshed. ${syncData.totalSolved} problems solved.`}
        </p>
      )}

      {loading && (
        <div role="status" aria-label="Loading profile stats">
          <KpiGrid>
            {Array.from({ length: placeholderCount }, (_, index) => (
              <StatTile key={index} loading />
            ))}
          </KpiGrid>
        </div>
      )}
      {error && (
        <div className="status-panel">
          <p role="alert">
            Could not load {title}: {error.message}
          </p>
          <button type="button" className="tab-button" onClick={retry}>
            Retry stats
          </button>
        </div>
      )}
      {!loading && !error && !data && <p className="status-panel">No {title} data found.</p>}
      {data && (
        <div className={"stats-" + platform}>
          <KpiGrid>
            {details.map(([label, value]) => (
              <StatTile key={label} label={String(label)} value={value} />
            ))}
          </KpiGrid>
        </div>
      )}

      <div className="panel-grid">
        {platform !== "github" && <RatingChart handle={handle} platform={platform} title={title} />}
        <SubmissionCalendar handle={handle} platform={platform} title={title} days={days} />
      </div>

      {data && (
        <ProblemTable
          platform={platform}
          handle={handle}
          refreshedAt={syncData?.syncedAt}
          problems={platform === "github" ? data.repositories || [] : data.problems || []}
          totalSolved={data.totalSolved ?? data.problemSolved}
          heading={
            {
              github: "Repositories",
              leetcode: "Recently solved problems",
              codeforces: "Solved problems",
            }[platform]
          }
        />
      )}
    </section>
  );
}

export default DetailedDashboard;
