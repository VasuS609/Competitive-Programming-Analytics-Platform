"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Home" },
  { href: "/progress", label: "Progress" },
  { href: "/detailed", label: "Detailed data" },
  { href: "/upsolving", label: "Upsolving" },
];

export default function DashboardHeader() {
  const pathname = usePathname();
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark">DS</span>
        <span>Competitive Programming and DSA Tracker</span>
      </div>
      <nav className="app-navigation" aria-label="Primary navigation">
        {links.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={pathname === href ? "active" : undefined}
            aria-current={pathname === href ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
