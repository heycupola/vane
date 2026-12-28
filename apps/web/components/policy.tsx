import { Lockup } from "@repo/ui/components/vane";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Credit } from "@/components/credit";
import { BILLING } from "@/lib/plan";
import { SUPPORT_EMAIL } from "@/lib/site";

/** The policies are about the hosted copy, so one that does not charge has none. */
export function PolicyLinks() {
  if (!BILLING) return null;
  return (
    <>
      <Link href="/privacy" className="quiet">
        Privacy
      </Link>
      <Link href="/terms" className="quiet">
        Terms
      </Link>
      <Link href="/refunds" className="quiet">
        Refunds
      </Link>
      <a href={`mailto:${SUPPORT_EMAIL}`} className="quiet">
        Support
      </a>
    </>
  );
}

export function Support() {
  return <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
}

export function Policy({
  title,
  updated,
  children,
}: {
  title: string;
  /** The day its words last changed. */
  updated: string;
  children: ReactNode;
}) {
  if (!BILLING) notFound();
  return (
    <>
      <header className="sky band" data-status="up">
        <div className="sp-wrap pt-5 pb-7">
          <nav aria-label="Vane">
            <Link href="/" aria-label="Vane" className="inline-block">
              <Lockup className="h-7.5" />
            </Link>
          </nav>
          <h1 className="display pt-7 text-[clamp(2rem,4vw,3.25rem)]">{title}</h1>
        </div>
      </header>
      <main className="sp-wrap">
        <div className="policy">
          <p className="text-soft">Last updated {updated}</p>
          {children}
        </div>
      </main>
      <footer className="sp-wrap colophon">
        <PolicyLinks />
        <Credit />
      </footer>
    </>
  );
}
