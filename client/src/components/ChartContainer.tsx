import type { ReactNode } from "react";

type ChartProps = {
  title: string;
  subtitle: string;
  actions?: ReactNode;
  loading: boolean;
  emptyState?: ReactNode;
  children: ReactNode;
};

export default function ChartCard({ title, subtitle, actions, loading, emptyState, children }: ChartProps) {
  return (
    <section className="analytics-card min-w-0 p-4 tabular-nums sm:p-5" aria-busy={loading}>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold tracking-tight">{title}</h3>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
        {actions}
      </header>
      <div className="min-h-60 text-sm text-slate-600">
        {loading ? (
          <div role="status" className="h-60 rounded-xl bg-gradient-to-b from-zinc-100 to-zinc-50 motion-safe:animate-pulse">
            <span className="sr-only">Loading {title}</span>
          </div>
        ) : emptyState ?? children}
      </div>
    </section>
  );
}
