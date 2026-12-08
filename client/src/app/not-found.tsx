import Link from "next/link";

export default function NotFound() {
  return (
    <section className="hero">
      <h1>Page not found</h1>
      <p className="hero-copy">Check the address or return to your dashboard.</p>
      <Link className="text-link" href="/">Go to home</Link>
    </section>
  );
}
