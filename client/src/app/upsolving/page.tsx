import type { Metadata } from "next";
import UpsolvingDashboard from "../../features/Upsolving/UpsolvingDashboard";

export const metadata: Metadata = { title: "Upsolving" };

export default function UpsolvingPage() {
  return <UpsolvingDashboard />;
}
