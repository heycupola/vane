import { Logo } from "@repo/ui/components/vane";
import Link from "next/link";
import { Demo, Switch } from "@/components/demo";
import { Footer } from "@/components/footer";
import { REPO_URL } from "@/lib/site";

const FEATURES = [
  {
    name: "Checked every minute",
    text: "Every URL is checked once a minute. Two failed tries in a row mark it down.",
  },
  {
    name: "Set by hand",
    text: "Set any service to operational, degraded or down, and clear it when you are done.",
  },
  {
    name: "Your own domain",
    text: "Every project gets a subdomain and can have one custom domain, with its certificate.",
  },
  {
    name: "90 days of history",
    text: "Uptime and incidents come from the checks. There is nothing to write up.",
  },
];

export default function Home() {
  return (
    <>
      <header className="spread flex items-center justify-between py-5">
        <Logo className="text-lg" />
        <nav className="flex items-center gap-6">
          <a href={REPO_URL} className="quiet">
            GitHub
          </a>
          <Link href="/login" className="button plain h-9 px-4">
            Sign in
          </Link>
        </nav>
      </header>

      <main className="spread">
        <div className="stage">
          <div className="grid items-center gap-x-16 gap-y-14 pt-[clamp(2.5rem,7vw,5rem)] pb-[clamp(3.5rem,7vw,5.5rem)] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
            <div>
              <h1 className="display text-[clamp(3.25rem,7.6vw,6rem)]">
                Status pages, and <em>nothing else.</em>
              </h1>
              <p className="mt-6 max-w-[31rem] text-lg leading-relaxed text-pretty text-soft">
                Add your services, connect your domain, and share one page that shows what is up.
                Vane keeps the last 90 days.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link href="/login" className="button">
                  Create a status page
                </Link>
                <a href={REPO_URL} className="quiet">
                  View source
                </a>
              </div>
            </div>
            <Switch />
          </div>

          <Demo />
        </div>

        <section
          aria-label="What you get"
          className="grid gap-x-8 gap-y-10 pt-[clamp(4rem,9vw,7rem)] sm:grid-cols-2 lg:grid-cols-4"
        >
          {FEATURES.map(({ name, text }) => (
            <div key={name} className="border-t border-line pt-5">
              <h2 className="font-medium">{name}</h2>
              <p className="mt-1.5 text-pretty text-soft">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <Footer />
    </>
  );
}
