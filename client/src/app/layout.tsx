import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ProfileProvider } from "../context/ProfileContext";
import DashboardHeader from "../components/DashboardHeader";
import "@fontsource-variable/geist/index.css";
import "../index.css";

export const metadata: Metadata = {
  title: { default: "Practice Tracker · Competitive programming analytics", template: "%s · Practice Tracker" },
  description: "Track public Codeforces, LeetCode, and GitHub activity in one dashboard.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ProfileProvider>
          <div className="app-shell">
            <a className="skip-link" href="#main-content">Skip to content</a>
            <DashboardHeader />
            <main id="main-content">{children}</main>
          </div>
        </ProfileProvider>
      </body>
    </html>
  );
}
