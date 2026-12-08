"use client";

import dynamic from "next/dynamic";
import { useState, type FormEvent, type ReactNode } from "react";
import { SUPPORTED_PLATFORMS, type PlatformId } from "../../config/platforms";
import type { Handles } from "../../contracts";
import { useProfile } from "../../context/useProfile";

const HomeDashboard = dynamic(() => import("./HomeDashboard"), {
  loading: () => <p className="status-panel" role="status">Loading overview…</p>,
});

const PLATFORM_MARKS = { codeforces: "CF", leetcode: "LC", github: "GH" };
const HANDLE_PATTERN = /^[a-z0-9_.-]{1,40}$/i;

function ProfileForm({ handles, onSave }: { handles: Handles; onSave: (value: Handles) => void }) {
  const [draft, setDraft] = useState(handles);
  const [invalid, setInvalid] = useState<PlatformId>();
  const [message, setMessage] = useState("");
  const hasHandles = Object.values(handles).some(Boolean);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = { ...draft };
    for (const { id, label } of SUPPORTED_PLATFORMS) {
      const handle = next[id].trim();
      if (handle && (!HANDLE_PATTERN.test(handle) || handle === "." || handle === "..")) {
        setInvalid(id);
        setMessage(`Enter a ${label} username using up to 40 letters, numbers, dots, hyphens, or underscores.`);
        event.currentTarget.querySelector<HTMLInputElement>(`#profile-${id}`)?.focus();
        return;
      }
      next[id] = handle;
    }
    if (!hasHandles && !Object.values(next).some(Boolean)) {
      setMessage("Enter at least one username to load your activity.");
      return;
    }
    setDraft(next);
    onSave(next);
    setMessage(Object.values(next).some(Boolean) ? "Profiles saved. See your overview below." : "Profiles cleared.");
  }

  return (
    <form onSubmit={save}>
      <p className="profile-hint" id="profile-hint">Enter any public username to get started. Profiles stay in this browser.</p>
      {SUPPORTED_PLATFORMS.map(({ id, label }) => (
        <label className="profile-field" key={id} htmlFor={`profile-${id}`}>
          <span className={`profile-mark profile-mark-${id}`} aria-hidden="true">{PLATFORM_MARKS[id]}</span>
          <span>{label}</span>
          <input
            id={`profile-${id}`}
            value={draft[id]}
            placeholder="Username"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={invalid === id || undefined}
            aria-describedby={invalid === id ? "profile-message" : "profile-hint"}
            onChange={(event) => {
              setDraft({ ...draft, [id]: event.target.value });
              setInvalid(undefined);
              setMessage("");
            }}
          />
        </label>
      ))}
      <button className="profile-submit" type="submit">
        {hasHandles ? "Update profiles" : "Load my dashboard"} <span aria-hidden="true">→</span>
      </button>
      {message && <p id="profile-message" role={invalid ? "alert" : "status"}>{message}</p>}
    </form>
  );
}

export default function HomeProfiles({ children }: { children: ReactNode }) {
  const { ready, handles, setHandles } = useProfile();

  return (
    <>
      <section className="home-hero" aria-labelledby="home-title">
        {children}
        <section className="home-profile" id="profiles" aria-labelledby="profiles-title">
          <h2 id="profiles-title">Your profiles</h2>
          {ready ? <ProfileForm handles={handles} onSave={setHandles} /> : <p role="status">Loading saved profiles…</p>}
        </section>
      </section>
      {ready && Object.values(handles).some(Boolean) && <HomeDashboard handles={handles} />}
    </>
  );
}
