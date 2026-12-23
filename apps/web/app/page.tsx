import type { Status } from "@repo/db";
import { Logo, Vane } from "@repo/ui/components/vane";
import Link from "next/link";
import { Demo } from "@/components/demo";
import { Footer } from "@/components/footer";
import { REPO_URL } from "@/lib/site";

const DIRECTIONS: { status: Status; name: string; text: string }[] = [
  { status: "up", name: "Up", text: "The service answers. We ask once a minute." },
  { status: "degraded", name: "Degraded", text: "Some checks failed, or you flagged a problem." },
  { status: "down", name: "Down", text: "Two tries in a row went unanswered." },
];

export default function Home() {
  return (
    <>
      <header className="column flex items-center justify-between py-6">
        <Logo className="text-lg" />
        <Link href="/login" className="quiet">
          Sign in
        </Link>
      </header>

      <main className="column">
        <div className="pt-[clamp(3.5rem,11vw,7rem)] pb-[clamp(3rem,8vw,4.5rem)]">
          <h1 className="title">Status pages, and nothing else.</h1>
          <p className="mt-5 max-w-[34rem] text-[1.0625rem] leading-relaxed text-pretty text-soft">
            Add your services, connect your domain, and share one page that shows what is up. Vane
            keeps the last 90 days.
          </p>
          <div className="mt-8 flex items-center gap-6">
            <Link href="/login" className="button">
              Create a status page
            </Link>
            <a href={REPO_URL} className="quiet">
              View source
            </a>
          </div>
        </div>

        <Demo />

        <section aria-label="What the arrow means" className="mt-16 grid gap-8 sm:grid-cols-3">
          {DIRECTIONS.map(({ status, name, text }) => (
            <div key={status}>
              <Vane status={status} className="size-6" />
              <h2 className="mt-4 font-medium">{name}</h2>
              <p className="mt-1 text-pretty text-soft">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <Footer />
    </>
  );
}
