import type { Metadata } from "next";
import Dashboard from "../../features/Dashboards/Dashboard";

export const metadata: Metadata = { title: "Progress" };

export default function ProgressPage() {
  return <Dashboard />;
}
