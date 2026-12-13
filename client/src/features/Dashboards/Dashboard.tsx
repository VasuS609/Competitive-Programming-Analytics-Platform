"use client";

import { useProfile } from "../../context/useProfile";
import ProgressDashboard from "./progress/ProgressDashboard";

export default function Dashboard() {
  const { ready, handles } = useProfile();
  if (!ready) return <p role="status">Loading your plan…</p>;
  return <ProgressDashboard key={JSON.stringify(handles)} handles={handles} />;
}
