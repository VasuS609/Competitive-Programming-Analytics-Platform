"use client";

import type { FormEvent } from "react";
import type { ProfileContextValue } from "../../contracts";
import { PLATFORM_IDS } from "../../config/platforms";
import { useState } from "react";
import dynamic from "next/dynamic";
import DashboardHeader from "../../components/DashboardHeader";
import { useProfile } from "../../context/useProfile";
import { SUPPORTED_PLATFORMS } from "../../config/platforms";

const HomeDashboard = dynamic(() => import("./HomeDashboard"), { loading: () => <p role="status">Loading dashboard…</p> });
const ProgressDashboard = dynamic(() => import("./progress/ProgressDashboard"), { loading: () => <p role="status">Loading progress…</p> });

function ProfileForm({ activePlatform, handles, setActivePlatform, setHandle }: Pick<ProfileContextValue, "activePlatform" | "handles" | "setActivePlatform" | "setHandle">) {
 
  const [draft, setDraft] = useState(handles[activePlatform] ?? "");
  const platform = SUPPORTED_PLATFORMS.find(({ id }) => id === activePlatform);

  const saveHandle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHandle(activePlatform, draft);
  };

  return (
    <form className="handle-form" onSubmit={saveHandle}>

      <label className="field-label items-center">
        Platform
        <select
          value={activePlatform}
          onChange={(event) => {
            const id = PLATFORM_IDS.find((platform) => platform === event.target.value);
            if (id) setActivePlatform(id);
          }}
          className="border rounded px-2 py-3"
        >
          {SUPPORTED_PLATFORMS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>

      <label className="field-label items-center">
        Username
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={`${platform?.label ?? activePlatform} username`}
          maxLength={40}
        />
      </label>
      
      <button type="submit" className="primary-button">Save</button>
    </form>
  );
}

function Dashboard({ progress = false }) {
  const { ready, activePlatform, handles, setActivePlatform, setHandle } = useProfile();
  const hasHandles = Object.values(handles).some(Boolean);

  return (
    <main className={`app-shell text-black${progress ? " progress-shell" : ""}`}>
      <DashboardHeader />

      {!ready ? <p className="status-panel" role="status">Loading saved profiles…</p> : progress ? <ProgressDashboard handles={handles} /> : <>
      <section className="hero">
        <p className="eyebrow ">Daily practice dashboard</p>
        <h1>One view for every platform profile.</h1>
        <p className="hero-copy">Track solved problems, ratings, and recent activity without jumping between tabs.</p>
      </section>

      <ProfileForm
        key={activePlatform}
        activePlatform={activePlatform}
        handles={handles}
        setActivePlatform={setActivePlatform}
        setHandle={setHandle}
      />

      {hasHandles ? (
        <HomeDashboard handles={handles} />
      ) : (
        <div className="status-panel text-center mt-8">
          Save a username above to populate your dashboard.
        </div>
      )}
      </>}
    </main>
  );
}

export default Dashboard;
