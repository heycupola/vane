import type { Design, Status } from "@repo/db";
import { Lockup } from "@repo/ui/components/vane";
import type { ReactNode } from "react";
import { signOut } from "@/app/dashboard/actions";
import { SubmitButton } from "@/components/form";
import { PageLink } from "@/components/page-link";

/** The top of a dashboard page: a slit of the sky its status page shows, and the way around. */
export function Band({
  status,
  design,
  inside = false,
  tabs,
  children,
}: {
  status: Status;
  /** Whether the page is inside a project, and so needs the way back to the list. */
  inside?: boolean;
  /** The design of the project the page is about. */
  design?: Design | null;
  /** The pages of the project the band is over. They stand on its horizon. */
  tabs?: ReactNode;
  children: ReactNode;
}) {
  return (
    <header className="sky band" data-status={status} data-design={design ?? undefined}>
      <div className="sp-wrap">
        <nav className="flex items-center justify-between gap-6 pt-5" aria-label="Vane">
          <PageLink href="/dashboard" aria-label="Vane">
            <Lockup className="h-7.5" />
          </PageLink>
          <div className="flex items-center gap-7">
            {inside && (
              <PageLink href="/dashboard" className="link">
                Projects
              </PageLink>
            )}
            <form action={signOut} className="flex">
              <SubmitButton className="link">Sign out</SubmitButton>
            </form>
          </div>
        </nav>
        <div
          className={`flex flex-wrap items-end justify-between gap-x-8 gap-y-3 pt-7 ${tabs ? "pb-6" : "pb-7"}`}
        >
          {children}
        </div>
        {tabs}
      </div>
    </header>
  );
}
