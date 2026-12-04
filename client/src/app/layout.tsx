import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ProfileProvider } from "../context/ProfileContext";
import "../index.css";

export const metadata: Metadata = {
  title: "Competitive Programming Analytics Platform",
  description: "Track competitive programming, problem solving, and development activity.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ProfileProvider>{children}</ProfileProvider>
      </body>
    </html>
  );
}
