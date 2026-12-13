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
        <div className="home-intro">
          <p className="home-kicker">Competitive programming analytics</p>
          <h1 id="home-title">Track your practice.<br /><em>Make it count.</em></h1>
          <p className="home-description">
            Bring your Codeforces, LeetCode, and GitHub activity into one dashboard.
            See what you solved, how often you practiced, and what to try next.
          </p>
          <a className="home-jump" href="#explore">Explore the dashboard <span aria-hidden="true">↓</span></a>
        </div>
      </HomeProfiles>

      <section className="home-explore" id="explore" aria-labelledby="explore-title">
        <h2 id="explore-title">Explore your workspace</h2>
        <div className="home-links">
          {sections.map(({ href, icon, label, description }) => (
            <Link className="home-link" key={href} href={href}>
              <span className={`home-icon home-icon-${icon}`} aria-hidden="true">
                {icon === "progress" ? "▥" : icon === "details" ? "≡" : "↻"}
              </span>
              <span className="home-link-arrow" aria-hidden="true">↗</span>
              <h3>{label}</h3>
              <p>{description}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
