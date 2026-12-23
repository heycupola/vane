import { HISTORY_DAYS } from "@repo/db";
import { Lockup, Rig } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import Link from "next/link";
import { Credit } from "@/components/credit";
import { Example } from "@/components/example";
import { Skies } from "@/components/skies";
import { CUPOLA_URL, DESCRIPTION, getSite, REPO_URL } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const STOPS = [
  ["up", "Up"],
  ["degraded", "Degraded"],
  ["down", "Down"],
] as const;

/** All there is to know about a page, as four readings. */
const READINGS = [
  ["Between checks", "1", "min"],
  ["History", String(HISTORY_DAYS), "days"],
  ["Your own domain", "1", "CNAME"],
  ["JavaScript", "0", "kB"],
] as const;

/** What Vane is, for search engines: the name to show for the site, and the product itself. */
function structuredData(url: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: "Vane", url },
      {
        "@type": "WebApplication",
        name: "Vane",
        url,
        description: DESCRIPTION,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Any",
        sameAs: REPO_URL,
        author: { "@type": "Organization", name: "Cupola", url: CUPOLA_URL },
      },
    ],
  };
}

export default async function Home() {
  const { url } = await getSite();
  return (
    <div className="turns">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(`${url}/`)) }}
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
          <h2 className="sp-wrap display">Read it from across the room.</h2>
          <Skies />
        </section>

        <section className="plate sp-wrap">
          <h2 className="display">The whole spec.</h2>
          <dl className="readings">
            {READINGS.map(([label, value, unit]) => (
              <div key={label}>
                <dt className="label">{label}</dt>
                <dd className="display">
                  {value}
                  <span> {unit}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="plate sky last" data-status="up">
          <h2 className="display">Up in a minute.</h2>
          <Link href="/login" className="plinth">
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
