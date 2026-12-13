"use client";

import Link from "next/link";
import JourneyTimeline from "../../components/JourneyTimeline";
import { useProfile } from "../../context/useProfile";
import useStats from "../../hooks/useStats";

export default function JourneyPage() {
  const { ready, handles } = useProfile();
  const profiles = [
    { id: "codeforces" as const, ...useStats(handles.codeforces, "codeforces") },
    { id: "leetcode" as const, ...useStats(handles.leetcode, "leetcode", true) },
    { id: "github" as const, ...useStats(handles.github, "github") },
  ].filter(row => handles[row.id]);

  if (!ready) return <p role="status">Loading profiles…</p>;
  return (
    <div className="journey-page">
      {profiles.length ? <JourneyTimeline profiles={profiles} /> : (
        <p className="status-panel"><Link className="text-link" href="/#profiles">Add a profile</Link> to see your milestones.</p>
      )}
    </div>
  );
}
