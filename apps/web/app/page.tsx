import { DESIGNS, HISTORY_DAYS } from "@repo/db";
import { Lockup, Rig } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import Link from "next/link";
import { Credit } from "@/components/credit";
import { Example } from "@/components/example";
import { Skies } from "@/components/skies";
import { CUPOLA_URL, DESCRIPTION, REPO_URL, SITE_URL } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const STOPS = [
  ["up", "Up"],
  ["degraded", "Degraded"],
  ["down", "Down"],
] as const;

const FACTS = [
  ["Checks", "Once a minute"],
  ["History", `${HISTORY_DAYS} days of uptime and incidents`],
  ["Address", "Your own domain, or one of ours"],
  ["Look", `${DESIGNS.length + 1} designs`],
] as const;

/** What Vane is, for search engines: the name to show for the site, and the product itself. */
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: "Vane", url: `${SITE_URL}/` },
    {
      "@type": "WebApplication",
      name: "Vane",
      url: `${SITE_URL}/`,
      description: DESCRIPTION,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any",
      sameAs: REPO_URL,
      author: { "@type": "Organization", name: "Cupola", url: CUPOLA_URL },
    },
  ],
};

export default function Home() {
  return (
    <div className="turns">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <section className="hero">
        <div className="sky" data-status="up" />
        <div className="sky" data-status="degraded" />
        <div className="sky" data-status="down" />

        <nav>
          <Lockup />
          <Link href="/login" className="link">
            Sign in
          </Link>
        </nav>

        <div className="stage">
          <div className="post">
            <Rig />
            <fieldset>
              <legend className="sr-only">Show the page when its services are</legend>
              {STOPS.map(([value, label]) => (
                <span key={value} className="contents">
                  <input
                    type="radio"
                    name="state"
                    id={`state-${value}`}
                    value={value}
                    defaultChecked={value === "up"}
                    className="sr-only"
                  />
                  <label htmlFor={`state-${value}`} className="stop">
                    {label}
                  </label>
                </span>
              ))}
            </fieldset>
          </div>
          <h1 className="display">
            <span>Status pages,</span> <span>nothing else.</span>
          </h1>
          <Link href="/login" className="foot plinth">
            Create a status page
          </Link>
        </div>
      </section>

      <main>
        <div className="sp-wrap">
          <Example today={Math.floor(Date.now() / 86_400_000)} />
        </div>

        <section className="plate">
          <h2 className="sp-wrap display">The sky shows the status</h2>
          <Skies />
        </section>

        <section className="plate sp-wrap">
          <h2 className="display">What you get</h2>
          <dl className="facts">
            {FACTS.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <Link href="/login" className="button">
            Create a status page
          </Link>
        </section>
      </main>

      <footer className="sp-wrap colophon">
        <Lockup />
        <a href={REPO_URL} className="quiet">
          Open source
        </a>
        <Credit />
      </footer>
    </div>
  );
}
