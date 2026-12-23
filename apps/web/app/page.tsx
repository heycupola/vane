import { Lockup, Rig } from "@repo/ui/components/vane";
import Link from "next/link";
import { Example } from "@/components/example";
import { CUPOLA_URL, REPO_URL } from "@/lib/site";

const STOPS = [
  ["up", "Up"],
  ["degraded", "Degraded"],
  ["down", "Down"],
] as const;

export default function Home() {
  return (
    <div className="turns">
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
            <span>Status pages,</span> <span>and nothing else.</span>
          </h1>
          <Link href="/login" className="foot plinth">
            Create a status page
          </Link>
        </div>
      </section>

      <main className="sp-wrap">
        <Example today={Math.floor(Date.now() / 86_400_000)} />
        <ul className="facts">
          <li>Checked every minute</li>
          <li>90-day history</li>
          <li>Your own domain</li>
          <li>
            <a href={REPO_URL}>Open source</a>
          </li>
          <li>
            <a href={CUPOLA_URL} className="no-underline">
              Cupola
            </a>
          </li>
        </ul>
      </main>
    </div>
  );
}
