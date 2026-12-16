"use client";

import { Skeleton } from "../../components/PageHeader";
import { useProfile } from "../../context/useProfile";
import ProgressDashboard from "./progress/ProgressDashboard";

export default function Dashboard() {
  const { ready, handles } = useProfile();
  if (!ready) return <Skeleton height={320} label="Loading your plan" />;
  return <ProgressDashboard key={JSON.stringify(handles)} handles={handles} />;
}
