"use client";

import PageHeader, { Skeleton } from "../../components/PageHeader";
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

  if (!ready) return <Skeleton label="Loading profiles" />;
  return (
    <div className="journey-page">
      <PageHeader title="Journey" subtitle="Follow your milestones across connected platforms." />
      {profiles.length ? <JourneyTimeline profiles={profiles} /> : (
        <p className="status-panel"><Link className="text-link" href="/#profiles">Add a profile</Link> to see your milestones.</p>
      )}
    </div>
  );
}
