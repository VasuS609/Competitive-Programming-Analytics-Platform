import { useEffect, useId, useRef, useState } from "react";
import { SUPPORTED_PLATFORMS } from "../config/platforms";
import "./journeyTimeline.css";

const labels = Object.fromEntries(SUPPORTED_PLATFORMS.map(p => [p.id, p.label]));
const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function formatDate(date) {
  return dateFormat.format(new Date(date + "T00:00:00Z"));
}

export default function JourneyTimeline({ profiles }) {
  const container = useRef(null);
  const heading = useId();
  const detail = useId();
  const [columns, setColumns] = useState(2);
  const [selection, setSelection] = useState(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setColumns(width >= 790 ? 4 : width >= 520 ? 3 : 2);
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  const events = profiles.flatMap(({ id, data }) => (data?.journey || []).map(event => ({
    ...event, key: JSON.stringify([id, data.handle, event.id]), source: labels[id],
  }))).sort((a, b) => a.date.localeCompare(b.date));
  const active = events.find(event => event.key === selection) || events[0];
  const pending = profiles.filter(p => p.loading).map(p => labels[p.id]);
  const missing = profiles.filter(p => p.error).map(p => labels[p.id]);
  const rows = [];
  for (let i = 0; i < events.length; i += columns) rows.push(events.slice(i, i + columns));

  return <section ref={container} className="content-panel journey" aria-labelledby={heading}>
    <header className="journey-head">
      <div><h2 id={heading}>Your coding journey</h2>
        {events.length > 0 && <p>From {formatDate(events[0].date)} · {events.length} {events.length === 1 ? "milestone" : "milestones"}</p>}
      </div>
      {events.length > 0 && <span className="journey-range">{[...new Set(events.map(event => event.source))].join(" · ")}</span>}
    </header>
    {pending.length > 0 && <p role="status">Loading history from {pending.join(", ")}…</p>}
    {missing.length > 0 && <p role="status">History unavailable for {missing.join(", ")}.</p>}
    {!events.length && !pending.length && <p>No dated milestones are available from these profiles yet.</p>}
    {active && <>
      <div className="journey-map" style={{ "--columns": columns }}>
        {rows.map((row, i) => <div key={i} className={"journey-row" + (i % 2 ? " backwards" : "")}
          style={{ "--used": row.length }}>
          {row.map((event, j) => <button key={event.key} type="button" className="journey-stop"
            aria-pressed={event.key === active.key} aria-controls={detail}
            aria-label={formatDate(event.date) + ", " + event.source + ", " + event.title}
            onClick={() => setSelection(event.key)}>
            <time dateTime={event.date}>{formatDate(event.date)}</time>
            <span className={"journey-dot" + (i === 0 && j === 0 ? " origin" : "")} />
            <span className="journey-label">{event.title}</span>
          </button>)}
        </div>)}
      </div>
      <div id={detail} className="journey-memory" aria-live="polite">
        <span>{active === events[0] ? "First recorded step · " : ""}{active.source} · {formatDate(active.date)}</span>
        <strong>{active.title}</strong><p>{active.detail}</p>
      </div>
    </>}
  </section>;
}
