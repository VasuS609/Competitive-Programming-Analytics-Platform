"use client";

import { ChartTooltip } from "./CustomTooltip";
import type { HeatmapDay, HeatmapResponse } from "../heatmapResponse";
import { useMemo, useState } from "react";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

const LEVEL_COLORS = [
  "var(--heatmap-level-0)",
  "var(--heatmap-level-1)",
  "var(--heatmap-level-2)",
  "var(--heatmap-level-3)",
  "var(--heatmap-level-4)",
];

const LABELS: Record<string, string> = {
  codeforces: "Codeforces",
  leetcode: "LeetCode",
  github: "GitHub",
};
const UNITS: Record<string, string> = { github: "push" };

function unitFor(platform: string, count: number) {
  const unit = UNITS[platform] || "submission";
  if (count === 1) return unit;
  return unit === "push" ? "pushes" : "submissions";
}

function levelFor(count: number, max: number) {
  if (!count || count <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
}

function formatLong(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function buildMonths(daily: HeatmapDay[]) {
  const months: {
    key: string;
    title: string;
    offset: number;
    daysInMonth: number;
    days: HeatmapDay[];
  }[] = [];

  for (const day of daily) {
    const key = day.date.slice(0, 7);
    let month = months[months.length - 1];

    if (!month || month.key !== key) {
      const first = new Date(`${key}-01T00:00:00Z`);

      const daysInMonth = new Date(
        Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
      ).getUTCDate();
      month = {
        key,
        title: first.toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }),
        offset: first.getUTCDay(),
        daysInMonth,
        days: [],
      };
      months.push(month);
    }
    month.days.push(day);
  }

  return months;
}

function ActivityHeatmap({ data }: { data: HeatmapResponse }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const daily = data.daily;
  const partial = daily.some((day) => day.partial);
  const months = useMemo(() => buildMonths(daily), [daily]);
  const max = useMemo(() => Math.max(1, ...daily.map((day) => day.total)), [daily]);
  const byDate = useMemo(() => Object.fromEntries(daily.map((day) => [day.date, day])), [daily]);
  const activeDate = hovered || selected;
  const tabDate = selected && byDate[selected] ? selected : daily[0]?.date;
  const hoveredDay = activeDate ? byDate[activeDate] : undefined;
  const hoveredEntries = hoveredDay ? Object.entries(hoveredDay.platforms) : [];

  return (
    <div className="heatmap">
      <div className="heatmap-head">

        <div className="heatmap-legend" aria-hidden="true">
          <span>Fewer events</span>

          <i style={{ background: `linear-gradient(90deg, ${LEVEL_COLORS.join(", ")})` }} />

          <span>More events</span>
        </div>
      </div>

      {hovered && hoveredDay && (
        <div className="heatmap-tip" aria-hidden>
          <ChartTooltip label={formatLong(hovered)}>
            <span>{hoveredDay.total} observed events{hoveredDay.partial && " · partial"}</span>
          </ChartTooltip>
        </div>
      )}
      <div className="heatmap-scroll">
        <div className="heatmap-container">
          <div className="heatmap-weekdays-col" aria-hidden="true">
            <div className="heatmap-weekdays-spacer" />
            <div className="heatmap-weekdays">
              {WEEKDAYS.map((label, index) => (
                <span className="heatmap-weekday" key={index}>
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div className="heatmap-months">
            {months.map((month) => (
              <div className="heatmap-month" key={month.key}>
                <h4>{month.title}</h4>
                <div className="heatmap-grid">
                  {Array.from({ length: month.offset }, (_, index) => (
                    <span key={`pad-${index}`} className="heatmap-pad" />
                  ))}
                  {Array.from({ length: month.daysInMonth }, (_, index) => {
                    const date = `${month.key}-${String(index + 1).padStart(2, "0")}`;
                    const day = byDate[date];
                    if (!day) return <span className="heatmap-cell future" key={date} />;
                    const level = levelFor(day.total, max);
                    return (
                      <button
                        type="button"
                        key={date}
                        className={`heatmap-cell level-${level}${activeDate === date ? " hovered" : ""}`}
                        tabIndex={tabDate === date ? 0 : -1}
                        data-date={date}
                        data-level={level}
                        data-partial={Boolean(day.partial)}
                        style={{ background: LEVEL_COLORS[level] }}
                        aria-label={`${day.total} observed events on ${formatLong(date)}${day.partial ? ", incomplete data" : ""}`}
                        onMouseEnter={() => setHovered(date)}
                        onFocus={() => {
                          setHovered(null);
                          setSelected(date);
                        }}
                        onClick={() => setSelected(date)}
                        onMouseLeave={() => setHovered(null)}
                        onKeyDown={(event) => {
                          const offsets: Record<string, number> = {
                            ArrowUp: -1,
                            ArrowDown: 1,
                            ArrowLeft: -7,
                            ArrowRight: 7,
                          };
                          const offset = offsets[event.key];
                          if (!offset) return;
                          event.preventDefault();
                          const target = new Date(`${date}T00:00:00Z`);
                          target.setUTCDate(target.getUTCDate() + offset);
                          const next = target.toISOString().slice(0, 10);
                          event.currentTarget
                            .closest(".heatmap-scroll")
                            ?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)
                            ?.focus();
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="heat-map-details" aria-live="polite">
        <strong>
          {hoveredDay
            ? `${formatLong(hoveredDay.date)} - ${hoveredDay.total} event${hoveredDay.total === 1 ? "" : "s"}`
            : `${data.totals.total} ${partial ? "observed " : ""}events on ${data.activeDays} active days`}
        </strong>
        {hoveredDay ? (
          hoveredEntries.length ? (
            hoveredEntries.map(([platform, count]) => (
              <span key={platform}>
                {LABELS[platform]} - {count} {unitFor(platform, count)}
              </span>
            ))
          ) : (
            <span>
              {hoveredDay.partial ? "Activity data is incomplete for this day" : "No activity"}
            </span>
          )
        ) : (
          <>
            <span>
              Current observed streak - {data.streak.current}{" "}
              {data.streak.current === 1 ? "day" : "days"}
            </span>
            <span>
              Longest observed streak - {data.streak.longest}{" "}
              {data.streak.longest === 1 ? "day" : "days"}
            </span>
            {partial && <span>Some days have incomplete provider coverage.</span>}
          </>
        )}
      </div>
    </div>
  );
}

export default ActivityHeatmap;
