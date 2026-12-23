import { Lockup, Rig } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import Link from "next/link";
import { Credit } from "@/components/credit";

export const metadata: Metadata = { title: "Page not found" };

/** Nothing to report: an overcast sky, and the vane as an outline. */
export default function NotFound() {
  return (
    <div data-status="unknown">
      <main className="hero tall">
        <div className="sky" data-status="unknown" />
        <nav>
          <Link href="/" aria-label="Vane">
            <Lockup />
          </Link>
        </nav>
        <div className="stage">
          <div className="post">
            <Rig className="settles" />
          </div>
          <h1 className="display">
            <span>No page at</span> <span>this address.</span>
          </h1>
          <Link href="/" className="foot plinth">
            Go home
          </Link>
        </div>
      </main>
      <footer className="sp-wrap flex min-h-22 items-center justify-end text-[0.9375rem] text-soft">
        <Credit />
      </footer>
    </div>
  );
}
