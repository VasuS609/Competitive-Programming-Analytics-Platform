import type { ReactNode } from "react";

export default function PageHeader({ title, subtitle, children }: {
  title: string;
  subtitle: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {children}
    </header>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return <span className="chip">{children}</span>;
}

export function Skeleton({ label, height = 240 }: { label: string; height?: number }) {
  return (
    <div className="skeleton motion-safe:animate-pulse" role="status" style={{ height }}>
      <span className="sr-only">{label}</span>
    </div>
  );
}
