"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CartesianGrid, Area, Bar, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SUPPORTED_PLATFORMS, type PlatformId } from "../../../config/platforms";
import { zoom, type Point } from "./history";

import SegmentedControl from "../../../components/SegmentedControl";
import { Skeleton } from "../../../components/PageHeader";
import { ChartTooltip } from "../../../components/CustomTooltip";
import { axis, grid, cursor, activeDot } from "../../../components/chartStyle";
import { firstActive, plotRows } from "./plotRows";

const ranges = [7, 30, 365, 0].map((value, i) => ({ value, label: ["7D", "30D", "1Y", "All"][i] }));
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
  const uid = useId();
  const history = rating ? points : firstActive(points, series);
  const length = history.length;
  const size = Math.min(view?.size ?? length, length);
  const start = Math.min(view?.start ?? 0, length - size);
  const active = series.filter(id => !hidden.includes(id));
  const platforms = SUPPORTED_PLATFORMS.filter(p => series.includes(p.id));
  const weekly = !rating && (!view || view.size > 30);
  const rows: (Point & { time?: number; end?: string; average?: number | null })[] = rating
    ? points.map(row => ({ ...row, time: Date.parse(row.date) }))
    : plotRows(history, active, start, size, weekly);
  const loading = status.includes("Loading");
  const range = view?.size ?? 0;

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
    <section className="analytics-card pg-card pg-history">
      <div className="pg-row pg-chart-head">
        <h2>{title}</h2>
        {!rating && (
          <SegmentedControl label="Activity range" options={ranges} value={range}
            onChange={days => setView(days ? { start: Math.max(0, length - days), size: days } : null)} />
        )}
      </div>
      <p className="pg-note">{rating ? "Rating after each contest" : weekly ? "Weekly totals · 7-day average per day (right axis)" : "Daily totals · 7-day average"}</p>
      <div className="pg-legend">
        {platforms.map(({ id, label, color }) => (
          <button key={id} aria-pressed={!hidden.includes(id)}
            onClick={() => setHidden(hidden.includes(id) ? hidden.filter(p => p !== id) : [...hidden, id])}>
            <i style={{ background: color }} />{label}
          </button>
        ))}
        {!rating && <span>┄ 7-day avg</span>}
      </div>
      {!length && (loading ? <Skeleton label={status} /> :
        <div className="grid h-60 place-items-center text-slate-600">{status || "No recorded activity yet."}</div>)}
      {length > 0 && (
        <div className="pg-plot" ref={plot}>
          <ResponsiveContainer width="100%" height={235} minWidth={0}>
            <ComposedChart data={rows} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid {...grid} />
              <XAxis {...axis} dataKey={rating ? "time" : "date"} type={rating ? "number" : "category"}
                domain={["dataMin", "dataMax"]} minTickGap={20} tickMargin={8}
                tickFormatter={value => label(rating ? value : Date.parse(value)).slice(0, size > 365 ? undefined : -5)} />
              <YAxis {...axis} width={40} allowDecimals={false} domain={rating ? ["auto", "auto"] : [0, "auto"]} />
              {weekly && <YAxis {...axis} yAxisId="average" orientation="right" width={32} />}
              <Tooltip isAnimationActive={false} cursor={cursor} content={({ active, payload, label: date }) => {
                if (!active || !payload?.length) return null;
                const end = payload[0].payload.end;
                const period = rating ? label(Number(date)) : date + (weekly && date !== end ? " – " + end : "");
                return <ChartTooltip active label={period} payload={payload} />;
              }} />
              <defs>
                {platforms.map(({ id, color }) => (
                  <linearGradient key={id} id={uid + id} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor={color} stopOpacity={0.3} />
                    <stop offset="1" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              {platforms.map(({ id, label, color }) => rating ? (
                <Area key={id} name={label} dataKey={id} hide={hidden.includes(id)} connectNulls
                  stroke={color} strokeWidth={2} fill={"url(#" + uid + id + ")"} fillOpacity={1}
                  dot={{ r: size > 60 ? 1 : 2.5 }} activeDot={activeDot} isAnimationActive={false} />
              ) : (
                <Bar key={id} name={label} dataKey={id} hide={hidden.includes(id)} stackId="activity"
                  maxBarSize={28} fill={color} isAnimationActive={false} />
              ))}
              {!rating && active.length > 0 && <Line name="7-day avg" dataKey="average" yAxisId={weekly ? "average" : 0}
                stroke="#334155" strokeDasharray="5 3" strokeWidth={2} dot={rows.length === 1 ? { r: 3 } : false} activeDot={activeDot} isAnimationActive={false} />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      {!rating && length > 0 && (
        <div className="pg-row pg-window">
          <span>{label(Date.parse(history[start].date))}{size > 1 && " – " + label(Date.parse(history[start + size - 1].date))}</span>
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
      {length > 0 && status && !loading && <p className="pg-note" role="status">{status}</p>}
    </section>
  );
}
