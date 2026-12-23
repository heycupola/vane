import { Lockup, Rig } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

/** Nothing to report: an overcast sky, and the vane as an outline. */
export default function NotFound() {
  return (
    <div data-status="unknown" className="pb-22">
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
            <span>No page</span> <span>at this address.</span>
          </h1>
          <Link href="/" className="foot plinth">
            Go home
          </Link>
        </div>
      </main>
    </div>
  );
}
