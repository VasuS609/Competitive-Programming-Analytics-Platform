"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useProfile } from "../../context/useProfile";

const ProgressDashboard = dynamic(() => import("./progress/ProgressDashboard"), {
  loading: () => <p className="status-panel" role="status">Loading progress…</p>,
});

export default function Dashboard() {
  const { ready, handles } = useProfile();
  const hasHandles = Object.values(handles).some(Boolean);

  return (
    <div className="progress-shell">
      <section className="hero">
        <h1>Practice progress</h1>
        <p className="hero-copy">Review your activity calendar, streaks, and weekly practice across platforms.</p>
        {hasHandles && <Link className="text-link" href="/#profiles">Manage profiles</Link>}
      </section>
      {!ready ? (
        <p className="status-panel" role="status">Loading saved profiles…</p>
      ) : hasHandles ? (
        <ProgressDashboard handles={handles} />
      ) : (
        <p className="status-panel"><Link className="text-link" href="/#profiles">Add a profile</Link> to see your practice history.</p>
      )}
    </div>
  );
}
