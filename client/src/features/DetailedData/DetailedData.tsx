"use client";

import Link from "next/link";
import DetailedDashboard from "./DetailedDashboard";
import { useProfile } from "../../context/useProfile";
import { SUPPORTED_PLATFORMS } from "../../config/platforms";

function DetailedData() {
  const { ready, activePlatform: preferred, handles, setActivePlatform } = useProfile();
  const connected = SUPPORTED_PLATFORMS.filter(({ id }) => handles[id]);
  const activePlatform = handles[preferred] ? preferred : (connected[0]?.id ?? preferred);
  const platform = SUPPORTED_PLATFORMS.find(({ id }) => id === activePlatform);
  const handle = handles[activePlatform];

  return (
    <>
      <section className="hero">
        <h1>Platform details</h1>
        <p className="hero-copy">
          Review ratings, recent submissions, and solved problems for your selected profile.
        </p>
      </section>

      {connected.length > 0 && <nav className="platform-tabs" aria-label="Platform details">
        {connected.map(({ id, label }) => (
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
      </nav>}

      {!ready ? (
        <p className="status-panel" role="status">
          Loading saved profiles…
        </p>
      ) : handle ? (
        <DetailedDashboard
          key={`${activePlatform}:${handle}`}
          handle={handle}
          platform={activePlatform}
          title={platform?.label ?? activePlatform}
        />
      ) : (
        <div className="status-panel">
          <Link className="text-link" href="/#profiles">Add a profile</Link> to view its stats and activity.
        </div>
      )}
    </>
  );
}

export default DetailedData;
