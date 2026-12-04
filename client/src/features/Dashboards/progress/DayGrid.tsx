import type { ReactNode } from "react";

import type { ProgressData, ProgressDay } from "../../../contracts";

import { useState } from "react";

import { domains, number, shortDate, streaks } from "./format";

function description(name: string, day: ProgressDay, combined?: boolean) {
  const activity =
    day.activeDay == null ? "Activity unknown" : day.activeDay ? "Active" : "Inactive";

  const fields = [
    ["solved", "solved"],
    ["commit", "commits"],
    ["openedPR", "PRs opened"],
    ["review", "reviews"],
    ["issue", "issues"],
  ] as const;

  const details = fields
    .filter(([key]) => Number.isFinite(day[key]))
    .map(([key, label]) => number(day[key]) + " " + label);

  if (!combined)
    details.unshift(day.points == null ? "Points unavailable" : number(day.points) + " pts");

  return [day.date, name, activity, ...details].join(" · ");
}

export default function DayGrid({
  data,
  loading,
  notice,
  platforms,
}: {
  data?: ProgressData | null;
  loading: boolean;
  platforms?: string[];
  notice?: ReactNode;
}) {
  const [selected, setSelected] = useState<{ name: string; date: string } | null>(null);

  const dates = data?.activeDays ?? [];

  const runs = streaks(dates);

  const rows: { name: string; days: ProgressDay[]; combined?: boolean }[] = [
    ...domains
      .filter((d) => !platforms || platforms.includes(d.platform))
      .map((d) => ({ name: d.name, days: data?.[d.id].daily ?? [] })),

    { name: "Any activity", days: dates, combined: true },
  ];

  const selectedDay = rows
    .find((r) => r.name === selected?.name)
    ?.days.find((d) => d.date === selected?.date);

  const firstRow = rows.findIndex(({ days }) => days.length > 0);

  return (
    <section className="content-panel pg-days">
      <header className="pg-heading">
        <h2>Active days</h2>

        <span>{data && shortDate(data.range.from) + " – " + shortDate(data.range.to)}</span>
      </header>

      <div className="pg-scroll" aria-label="Daily activity by domain">
        {rows.map(({ name, days, combined }, rowIndex) => {
          const peak = Math.max(1, ...days.map((day) => day.points ?? 0));

          return (
            <div className={"pg-row" + (combined ? " pg-any" : "")} key={name}>
              <b>{name}</b>

              {days.map((day, dayIndex) => {
                const unknown = day.activeDay == null;

                const level = combined
                  ? Number(day.activeDay) * 4
                  : Math.ceil(((day.points ?? 0) / peak) * 4);

                const label = description(name, day, combined);

                const select = () => setSelected({ name, date: day.date });

                const tabbable =
                  selected && selectedDay
                    ? selected.name === name && selected.date === day.date
                    : rowIndex === firstRow && dayIndex === 0;

                return (
                  <button
                    key={day.date}
                    type="button"
                    className={`pg-day pg-level-${level}`}
                    tabIndex={tabbable ? 0 : -1}
                    data-row={rowIndex}
                    data-column={dayIndex}
                    data-unknown={unknown}
                    data-active={day.activeDay === true}
                    title={label}
                    aria-label={label}
                    onFocus={select}
                    onClick={select}
                    onKeyDown={(event) => {
                      const moves: Record<string, [number, number]> = {
                        ArrowLeft: [0, -1],
                        ArrowRight: [0, 1],
                        ArrowUp: [-1, 0],
                        ArrowDown: [1, 0],
                      };

                      const move = moves[event.key];

                      if (!move) return;

                      event.preventDefault();

                      const [row, column] = move;

                      event.currentTarget
                        .closest(".pg-scroll")

                        ?.querySelector<HTMLButtonElement>(
                          `[data-row="${rowIndex + row}"][data-column="${dayIndex + column}"]`,
                        )
                        ?.focus();
                    }}
                  >
                    {unknown ? "?" : day.activeDay ? "•" : ""}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <p className="pg-inspect">
        {selected && selectedDay
          ? description(selected.name, selectedDay, selected.name === "Any activity")
          : (notice ??
            (loading
              ? "Loading daily activity…"
              : "Select a day for details. A dot marks activity. ? means unknown."))}
      </p>

      <p>
        Recorded points this period ·{" "}
        {rows
          .filter((row) => !row.combined)
          .map(
            (row) =>
              row.name +
              " " +
              (row.days.some((day) => day.points != null)
                ? number(row.days.reduce((sum, day) => sum + (day.points ?? 0), 0))
                : "unavailable"),
          )
          .join(" · ")}
      </p>

      <p className="pg-streaks">
        <strong>Current streak</strong> {runs.current} <strong>Longest streak</strong>{" "}
        {runs.longest} <span>days in this period</span>
      </p>
    </section>
  );
}
