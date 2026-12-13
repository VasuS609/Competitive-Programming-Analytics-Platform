"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Home" },
  { href: "/progress", label: "Progress" },
  { href: "/journey", label: "Journey" },
  { href: "/detailed", label: "Platform details" },
  { href: "/upsolving", label: "Upsolving" },
];

export default function DashboardHeader() {
  const pathname = usePathname();
  return (
    <header className="topbar">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">&gt;_</span>
        <span>Practice Tracker</span>
      </Link>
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
