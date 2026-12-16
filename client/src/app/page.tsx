import { ArrowUpRight, ChartNoAxesCombined, ListChecks, RotateCcw } from "lucide-react";
import PageHeader from "../components/PageHeader";
import Link from "next/link";
import HomeProfiles from "../features/Dashboards/HomeProfiles";
import "./home.css";

const sections = [
  {
    href: "/progress",
    icon: "progress",
    label: "Progress",
    description: "Plan today’s practice and explore your activity and contest ratings.",
  },
  {
    href: "/detailed",
    icon: "details",
    label: "Platform details",
    description: "Explore ratings, solved problems, and public repositories by account.",
  },
  {
    href: "/upsolving",
    icon: "contests",
    label: "Upsolving",
    description: "Find missed contest problems and pick up where you left off.",
  },
] as const;

export default function HomePage() {
  return (
    <>
      <HomeProfiles>
        <PageHeader title="Practice overview" subtitle="Review your recent work across Codeforces, LeetCode and GitHub.">
          <a className="text-link text-sm" href="#explore">Explore your workspace ↓</a>
        </PageHeader>
      </HomeProfiles>

      <section className="home-explore" id="explore" aria-labelledby="explore-title">
        <h2 id="explore-title">Explore your workspace</h2>
        <div className="home-links">
          {sections.map(({ href, icon, label, description }) => (
            <Link className="analytics-card home-link" key={href} href={href}>
              <span className="home-icon" aria-hidden="true">
                {icon === "progress" ? <ChartNoAxesCombined /> : icon === "details" ? <ListChecks /> : <RotateCcw />}
              </span>
              <ArrowUpRight className="home-link-arrow" aria-hidden size={18} />
              <h3>{label}</h3>
              <p>{description}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
