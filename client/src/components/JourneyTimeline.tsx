"use client";

import { Skeleton } from "./PageHeader";
import type { CSSProperties } from "react";
import type { PlatformId } from "../config/platforms";
import type { ProfileStats } from "../contracts";
import { useEffect, useId, useRef, useState } from "react";
import { SUPPORTED_PLATFORMS } from "../config/platforms";
import "./journeyTimeline.css";

const labels = Object.fromEntries(SUPPORTED_PLATFORMS.map((p) => [p.id, p.label]));
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(date: string) {
  return dateFormat.format(new Date(date + "T00:00:00Z"));
}

export default function JourneyTimeline({
  profiles,
}: {
  profiles: { id: PlatformId; data: ProfileStats | null; loading: boolean; error: Error | null }[];
}) {
  const container = useRef<HTMLElement>(null);
  const heading = useId();
  const detail = useId();
  const [columns, setColumns] = useState(2);
  const [selection, setSelection] = useState<string | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setColumns(width >= 1040 ? 4 : width >= 510 ? 3 : 2);
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  const events = profiles
    .flatMap(({ id, data }) =>
      (data?.journey || []).map((event) => ({
        ...event,
        key: JSON.stringify([id, data?.handle, event.id]),
        source: labels[id],
        color: "var(--" + id + ")",
      })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const index = Math.max(
    0,
    events.findIndex((event) => event.key === selection),
  );
  const active = events[index];

  const pending = profiles.filter((p) => p.loading).map((p) => labels[p.id]);
  const missing = profiles.filter((p) => p.error).map((p) => labels[p.id]);
  const rows = [];
  for (let i = 0; i < events.length; i += columns) rows.push(events.slice(i, i + columns));

  return (
    <section ref={container} className="analytics-card journey" aria-labelledby={heading}>
      <header className="journey-head">
        <h2 id={heading}>Milestones</h2>
        {active && (
          <p>
            Select a milestone or use the arrow keys to read its story.
          </p>
        )}
      </header>
      {pending.length > 0 && <Skeleton label={"Loading " + pending.join(", ")} />}
      {missing.length > 0 && <p role="status">History unavailable for {missing.join(", ")}.</p>}
      {!active && !pending.length && (
        <p>No dated milestones are available from these profiles yet.</p>
      )}
      {active && (
        <div className="journey-body">
          <div className="journey-map" style={{ "--columns": columns } as CSSProperties}>
            {rows.map((row, i) => (
              <div
                key={i}
                className={"journey-row" + (i % 2 ? " backwards" : "")}
                data-complete={index >= (i + 1) * columns}
                style={{
                  "--used": row.length,
                  "--progress": Math.max(0, Math.min(columns, index - i * columns + 0.5)) / columns * 100 + "%",
                } as CSSProperties}
              >
                {row.map((event, j) => (
                  <button
                    key={event.key}
                    type="button"
                    className="journey-stop"
                    style={{ "--source": event.color } as CSSProperties}
                    data-past={i * columns + j < index}
                    tabIndex={event.key === active.key ? 0 : -1}
                    onKeyDown={e => {
                      const change = { ArrowRight: 1, ArrowDown: 1, ArrowUp: -1, ArrowLeft: -1 };
                      if (!(e.key in change)) return;
                      e.preventDefault();
                      const next = index + change[e.key as keyof typeof change];
                      if (!events[next]) return;
                      setSelection(events[next].key);
                      container.current?.querySelectorAll<HTMLButtonElement>(".journey-stop")[next]?.focus();
                    }}
                    aria-pressed={event.key === active.key}
                    aria-controls={detail}
                    aria-label={formatDate(event.date) + ", " + event.source + ", " + event.title}
                    onClick={() => setSelection(event.key)}
                  >
                    <time dateTime={event.date}>{formatDate(event.date)}</time>
                    <span
                      aria-hidden="true"
                      className={"journey-dot" + (i === 0 && j === 0 ? " origin" : "")}
                    />
                    <span className="journey-label">{event.title}</span>
                    <span className="journey-source">{event.source}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="journey-memory">
            <div className="journey-story" id={detail} aria-live="polite" aria-atomic="true">
              <div className="journey-byline">
                {active.source} <span>·</span> {formatDate(active.date)}
              </div>
              <h3>{active.title}</h3>
              <p>{active.detail}</p>
            </div>
            {events.length > 1 && (
              <div className="journey-pager">
                <span>
                  Milestone {index + 1} of {events.length}
                </span>
                <button
                  type="button"
                  aria-label="Previous milestone"
                  aria-controls={detail}
                  disabled={index === 0}
                  onClick={() => setSelection(events[index - 1].key)}
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label="Next milestone"
                  aria-controls={detail}
                  disabled={index === events.length - 1}
                  onClick={() => setSelection(events[index + 1].key)}
                >
                  →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
