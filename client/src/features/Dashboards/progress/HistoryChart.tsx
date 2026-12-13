import { useEffect, useRef, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SUPPORTED_PLATFORMS, type PlatformId } from "../../../config/platforms";
import { zoom, type Point } from "./history";

const colors = { codeforces: "#466aa4", leetcode: "#bd7527", github: "#348276" };
const format = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
const label = (value: number) => format.format(value);

type Props = {
  title: string;
  points: Point[];
  series: PlatformId[];
  rating?: boolean;
  status: string;
};

export default function HistoryChart({ title, points, series, rating, status }: Props) {
  const plot = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<PlatformId[]>([]);
  const [view, setView] = useState<{ start: number; size: number } | null>(null);
  const length = points.length;
  const size = Math.min(view?.size ?? length, length);
  const start = Math.min(view?.start ?? 0, length - size);
  const rows = points.slice(start, start + size).map(row => ({ ...row, time: Date.parse(row.date) }));

  useEffect(() => {
    const node = plot.current;
    if (!node || !length || rating) return;
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey || !event.deltaY) return;
      const rect = node!.getBoundingClientRect();
      const anchor = Math.min(1, Math.max(0, (event.clientX - rect.left - 40) / (rect.width - 56)));
      const next = zoom(length, start, size, event.deltaY < 0 ? 0.6 : 1.7, anchor);
      if (next.size === size) return;
      event.preventDefault();
      setView(next);
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [length, start, size, rating]);

  return (
    <section className="pg-card pg-history">
      <div className="pg-row">
        <h2>{title}</h2>
        {!rating && length > 0 && (
          <div className="pg-ranges">
            {[7, 30, 365, 0].map((days, i) => (
              <button key={days} aria-pressed={days ? size === days && length > days : size === length}
                onClick={() => setView(days ? { start: Math.max(0, length - days), size: days } : null)}>
                {["7D", "30D", "1Y", "All"][i]}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="pg-legend">
        {SUPPORTED_PLATFORMS.filter(p => series.includes(p.id)).map(({ id, label }) => (
          <button key={id} aria-pressed={!hidden.includes(id)}
            onClick={() => setHidden(hidden.includes(id) ? hidden.filter(p => p !== id) : [...hidden, id])}>
            <i style={{ background: colors[id] }} />{label}
          </button>
        ))}
      </div>
      {length > 0 && (
        <div className="pg-plot" ref={plot}>
          <ResponsiveContainer width="100%" height={235} minWidth={0}>
            <LineChart data={rows} margin={{ top: 12, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e7e9eb" strokeDasharray="3 4" />
              <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]}
                ticks={rows.filter((_, i) => i % Math.ceil(size / 7) === 0).map(row => row.time)}
                tickFormatter={label} minTickGap={24} tickMargin={10} axisLine={false} tickLine={false} />
              <YAxis width={40} allowDecimals={false} axisLine={false} tickLine={false}
                domain={rating ? ["auto", "auto"] : [0, "auto"]} />
              <Tooltip labelFormatter={time => label(Number(time))}
                contentStyle={{ borderRadius: 10, borderColor: "#ddd", fontSize: 13 }} />
              {SUPPORTED_PLATFORMS.filter(p => series.includes(p.id)).map(({ id, label }) => (
                <Line key={id} name={label} dataKey={id} hide={hidden.includes(id)}
                  stroke={colors[id]} dot={size <= 10 || rating ? { r: size > 60 ? 1 : 3 } : false}
                  strokeWidth={size > 400 ? 1.3 : 2.1} isAnimationActive={false} connectNulls={rating} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {!rating && length > 0 && (
        <div className="pg-row pg-window">
          <span>{label(rows[0].time)}{size > 1 && " – " + label(rows[size - 1].time)}</span>
          {size < length ? (
            <input type="range" aria-label="Move through activity history" min={0} max={length - size}
              value={start} onChange={e => setView({ start: Number(e.target.value), size })} />
          ) : <span>Scroll over the plot to zoom</span>}
          <div>
            <button disabled={size >= length} aria-label="Zoom out" onClick={() => setView(zoom(length, start, size, 2, .5))}>−</button>
            <button disabled={size <= 1} aria-label="Zoom in" onClick={() => setView(zoom(length, start, size, .5, .5))}>+</button>
          </div>
        </div>
      )}
      {status && <p className="pg-note" role="status">{status}</p>}
    </section>
  );
}
