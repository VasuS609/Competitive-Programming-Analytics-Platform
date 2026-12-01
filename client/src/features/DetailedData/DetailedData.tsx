"use client";

import Link from "next/link";
import DashboardHeader from "../../components/DashboardHeader";
import DetailedDashboard from "./DetailedDashboard";
import { useProfile } from "../../context/useProfile";
import { SUPPORTED_PLATFORMS } from "../../config/platforms";

function DetailedData() {
  const { ready, activePlatform, handles, setActivePlatform } = useProfile();
  const platform = SUPPORTED_PLATFORMS.find(({ id }) => id === activePlatform);
  const handle = handles[activePlatform];

  return (
    <main className="app-shell text-black">
      <DashboardHeader />

      <section className="hero">
        <p className="eyebrow">Detailed progress</p>
        <h1>Profile data, one platform at a time.</h1>
        <p className="hero-copy">Review ratings, recent submissions, and solved problems for your selected profile.</p>
      </section>

      <nav className="platform-tabs" aria-label="Platform details">
        {SUPPORTED_PLATFORMS.map(({ id, label }) => (
          <button
            key={id}
            className={`tab-button ${activePlatform === id ? "active" : ""}`}
            aria-pressed={activePlatform === id}
            onClick={() => setActivePlatform(id)}
            type="button"
          >
            {label}
          </button>
        ))}
      </nav>

      {!ready ? <p className="status-panel" role="status">Loading saved profiles…</p> : handle ? (
        <DetailedDashboard
          key={`${activePlatform}:${handle}`}
          handle={handle}
          platform={activePlatform}
          title={platform?.label ?? activePlatform}
        />
      ) : (
        <div className="status-panel">
          Add your username on <Link href="/">Home</Link> to view {platform?.label ?? activePlatform} details.
        </div>
      )}
    </main>
  );
}

export default DetailedData;
