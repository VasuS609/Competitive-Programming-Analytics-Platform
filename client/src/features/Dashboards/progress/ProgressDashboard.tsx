"use client";

import TrendBadge from "../../../components/TrendBadge";
import PageHeader, { Chip, Skeleton } from "../../../components/PageHeader";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Handles } from "../../../contracts";
import { SUPPORTED_PLATFORMS } from "../../../config/platforms";
import DailyPlan from "./DailyPlan";
import HistoryChart from "./HistoryChart";
import { activityPoints, ratingPoints } from "./history";
import useHistory from "./useHistory";
import "./progress.css";

const utcToday = () => new Date().toISOString().slice(0, 10);

export default function ProgressDashboard({ handles }: { handles: Handles }) {
  const [day, setDay] = useState(utcToday);
  useEffect(() => {
    const timer = window.setInterval(() => setDay(utcToday()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  return <ProgressDay key={day} day={day} handles={handles} />;
}

function ProgressDay({ handles, day }: { handles: Handles; day: string }) {
  const { activity, ratings, errors, retry } = useHistory(handles, day);
  const connected = SUPPORTED_PLATFORMS.filter(p => handles[p.id]);
  const contests = connected.filter(p => p.id !== "github");
  const points = activityPoints(activity, day);
  const ratingRows = ratingPoints(ratings);
  const activityNotes = connected.map(({ id, label }) => {
    const source = activity[id];
    if (errors.includes("activity" + id)) return label + " activity unavailable.";
    if (!source) return "Loading " + label + "…";
    if (source.unit === "pushes") {
      return source.from && source.from <= day
        ? "GitHub shows public pushes. Coverage before " + source.from + " is partial."
        : "GitHub shows a partial list of recent public pushes.";
    }
    return source.note;
  });
  const ratingNotes = contests.map(({ id, label }) => {
    if (errors.includes("ratings" + id)) return label + " ratings unavailable.";
    if (!ratings[id]) return "Loading " + label + "…";
    if (!ratings[id].length) return "No rated contests on " + label + ".";
  });

  return (
    <div className="pg-dashboard">
      <PageHeader title="Progress" subtitle="Plan today’s practice and review your activity over time.">
        <Chip>
          <time dateTime={day}>{new Date(day).toLocaleDateString("en-GB", {
          weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
        })} · UTC</time>
        </Chip>
      </PageHeader>
      <div className="pg-top panel-grid">
        <DailyPlan handles={handles} day={day} activity={activity} />
        <section className="analytics-card pg-card pg-today">
          <h2>Today’s activity</h2>
          {!connected.length && <p>Connect a profile to see today’s work, activity history and ratings.</p>}
          {connected.map(({ id, label, color }) => {
            const data = activity[id];
            const previous = points.at(-2)?.[id];
            return (
              <div className="pg-record" key={id}>
                <div className="pg-row">
                  <strong><i style={{ background: color }} />{label}</strong>
                  <div>{data ? (data.counts[day] ?? 0) + " " + data.unit :
                    errors.includes("activity" + id) ? "Unavailable" : <Skeleton label={"Loading " + label} height={20} />}</div>
                </div>
                {data && previous != null && (
                  <TrendBadge delta={(data.counts[day] ?? 0) - previous} label="vs yesterday" />
                )}
                {!!data?.solves?.length && (
                  <details>
                    <summary>{data.solves.length} {(id === "leetcode" ? "recent accept" : "new solve") + (data.solves.length === 1 ? "" : "s")}</summary>
                    {data.solves.map((s, i) => <p key={i}>{s.name} · {s.rating ?? s.difficulty ?? "Unrated"}</p>)}
                  </details>
                )}
              </div>
            );
          })}
          <div className="pg-row pg-foot">
            <Link href="/#profiles">{connected.length ? "Manage profiles" : "Add a profile"} →</Link>
            {!!errors.length && <button onClick={retry}>Retry</button>}
          </div>
        </section>
      </div>
      <div className="panel-grid">
        {!!connected.length && <HistoryChart title="Activity history" points={points}
          series={connected.map(p => p.id)} status={activityNotes.filter(Boolean).join(" ")} />}
        {!!contests.length && <HistoryChart rating title="Contest ratings" points={ratingRows}
          series={contests.map(p => p.id)} status={ratingNotes.filter(Boolean).join(" ")} />}
      </div>
    </div>
  );
}
