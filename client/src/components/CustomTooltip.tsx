import type { ReactNode } from "react";
import TrendBadge from "./TrendBadge";

type Entry = { name?: string | number; value?: unknown; color?: string; payload?: { delta?: number } };

export function ChartTooltip({ active, label, payload, children }: {
  active?: boolean;
  label?: ReactNode;
  payload?: readonly Entry[];
  children?: ReactNode;
}) {
  if (!children && (!active || !payload?.length)) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload?.map(({ name, value, color, payload: point }) => (
        <div key={name}>
          <p className="flex items-center gap-2">
            <i className="size-2 rounded-full" style={{ background: color }} />
            {name}
            <b className="ml-auto pl-3">{typeof value === "number" ? value.toLocaleString("en-US", { maximumFractionDigits: 2 }) : String(value)}</b>
          </p>
          {point?.delta != null && <TrendBadge delta={point.delta} label="vs previous" />}
        </div>
      ))}
      {children}
    </div>
  );
}

export default function CustomTooltip({ label, name, value, delta }: {
  label: string;
  name: string;
  value: number;
  delta?: number;
}) {
  return <ChartTooltip active label={label} payload={[{ name, value, payload: { delta } }]} />;
}
