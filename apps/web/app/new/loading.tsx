import { Lockup } from "@repo/ui/components/vane";
import { Credit } from "@/components/credit";

/**
 * A new project while the page is on its way: the same sky, question and action, not yet to be
 * used. Everything stands where it will, so nothing moves when it can be.
 */
export default function Loading() {
  return (
    <div className="flex min-h-svh flex-col">
      <main className="hero all min-h-0 flex-1" aria-busy="true">
        <div className="sky" />
        <nav aria-label="Vane">
          <Lockup />
        </nav>
        <div className="door">
          <div className="naming">
            <input
              className="display"
              placeholder="Project name"
              aria-label="Project name"
              disabled
            />
            <button type="button" className="plinth" disabled>
              Create project
            </button>
            <p />
          </div>
        </div>
        <footer>
          <Credit />
        </footer>
      </main>
    </div>
  );
}
