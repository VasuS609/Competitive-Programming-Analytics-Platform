"use client";

import { House, ChartNoAxesCombined, Route, PanelsTopLeft, ListChecks } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Home", icon: House },
  { href: "/progress", label: "Progress", icon: ChartNoAxesCombined },
  { href: "/journey", label: "Journey", icon: Route },
  { href: "/detailed", label: "Platform details", icon: PanelsTopLeft },
  { href: "/upsolving", label: "Upsolving", icon: ListChecks },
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
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-label={label}
            className={pathname === href ? "active" : undefined}
            aria-current={pathname === href ? "page" : undefined}
          >
            <Icon size={17} aria-hidden />
            {href === "/detailed" ? <><span>Platform </span>details</> : label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
