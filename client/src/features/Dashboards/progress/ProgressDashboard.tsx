import type { Handles } from "../../../contracts";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import useProgress from "../../../hooks/useProgress";
import useHeatmap from "../../../hooks/useHeatmap";
import ActivityHeatmap from "../../../components/ActivityHeatmap";
import JourneyTimeline from "../../../components/JourneyTimeline";
import useStats from "../../../hooks/useStats";
import DayGrid from "./DayGrid";
import { domains, shortDate } from "./format";
import RatingChart from "../../DetailedData/components/RatingChart";
import SubmissionCalendar from "../../DetailedData/components/SubmissionCalendar";
import "./progress.css";

export default function ProgressDashboard({ handles }: { handles: Handles }) {
  const { data, loading, error, retry } = useProgress(handles);

  const heatmap = useHeatmap(handles, 3);
  const profiles = [
    { id: "codeforces" as const, ...useStats(handles.codeforces, "codeforces") },
    { id: "leetcode" as const, ...useStats(handles.leetcode, "leetcode") },
    { id: "github" as const, ...useStats(handles.github, "github") },
  ].filter((row) => handles[row.id]);
  const connected = domains.filter((domain) => handles[domain.platform]);

  return (
    <section className="dashboard-stack pg-dashboard">
      <details className="content-panel">
        <summary>How to read your progress</summary>

        <p>
          The weekly charts count days with observed activity. A day is unknown when the platform
          has not provided enough history.
        </p>

        {data && (
          <p>
            LeetCode earns {data.rules.dsa.easy}, {data.rules.dsa.medium} or {data.rules.dsa.hard}{" "}
            points per observed easy, medium or hard solve. Codeforces gives points the first time
            you solve a problem. The points depend on its rating. GitHub awards points for commits,
            pull requests, reviews and issues when contribution details are available.
          </p>
        )}
      </details>

      <section className="content-panel">
        <h2>Submission and push calendar</h2>
        {heatmap.loading ? (
          <p role="status">Loading calendar…</p>
        ) : heatmap.error ? (
          <p role="alert">{heatmap.error.message}</p>
        ) : (
          heatmap.data && <ActivityHeatmap data={heatmap.data} />
        )}
      </section>
      {loading && <p role="status">Loading activity…</p>}

      {error && (
        <p role="alert">
          {error.message} <button onClick={retry}>Retry</button>
        </p>
      )}

      {data && (
        <>
          {connected.map(({ id, source, platform }) => (
            <div key={id}>
              {data.platformStatus[platform]?.error && (
                <p role="alert">
                  {source} · {data.platformStatus[platform]?.error}
                </p>
              )}

              {!data[id].coverage.complete && (
                <p>
                  {source} · {data[id].coverage.reason || "Partial activity history"}
                </p>
              )}
            </div>
          ))}

          <section className="content-panel">
            <h2>Active days each week</h2>

            {connected.map(({ id, source, color }) => (
              <div key={id}>
                <h3>{source}</h3>

                {data[id].weekly.some((week) => week.activeDays != null) ? (
                  <ResponsiveContainer width="100%" height={150}>
                    <BarChart data={data[id].weekly}>
                      <XAxis dataKey="week" tickFormatter={shortDate} />
                      <YAxis domain={[0, 7]} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="activeDays" name="Active days" fill={color} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p>Weekly activity unavailable.</p>
                )}
              </div>
            ))}
          </section>

          <DayGrid
            data={data}
            loading={false}
            platforms={connected.map((domain) => domain.platform)}
          />
        </>
      )}

      {connected.map(({ platform, source }) => (
        <SubmissionCalendar
          overview
          key={platform}
          platform={platform}
          title={source}
          handle={handles[platform]}
          days={7}
        />
      ))}

      {connected
        .filter((domain) => domain.platform !== "github")
        .map(({ platform, source }) => (
          <RatingChart
            key={platform}
            platform={platform}
            title={source + " contest"}
            handle={handles[platform]}
          />
        ))}

      <JourneyTimeline profiles={profiles} />
    </section>
  );
}
