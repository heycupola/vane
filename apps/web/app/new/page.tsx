import { Lockup } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import { signOut } from "@/app/dashboard/actions";
import { Credit } from "@/components/credit";
import { SubmitButton } from "@/components/form";
import { NewProject } from "@/components/new-project";
import { PageLink } from "@/components/page-link";
import { PlanNotice } from "@/components/plan-notice";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "New project", robots: { index: false } };

/**
 * A new project, and the first thing someone without one sees. Like the way in, it is all sky:
 * one question and one action.
 */
export default async function New({
  searchParams,
}: {
  searchParams: Promise<{ confirming?: string }>;
}) {
  const user = await requireUser();
  // Only someone who has a project has a list to go back to.
  const first = !(await db()
    .prepare("SELECT 1 FROM projects WHERE user_id = ? LIMIT 1")
    .bind(user.id)
    .first());

  return (
    <div className="flex min-h-svh flex-col">
      <PlanNotice confirming={(await searchParams).confirming !== undefined} />
      <main className="hero all min-h-0 flex-1">
        <div className="sky" />
        <nav aria-label="Vane">
          <PageLink href="/dashboard" aria-label="Vane">
            <Lockup />
          </PageLink>
          <div className="flex items-center gap-7">
            {!first && (
              <PageLink href="/dashboard" className="link">
                Projects
              </PageLink>
            )}
            <form action={signOut} className="flex">
              <SubmitButton className="link">Sign out</SubmitButton>
            </form>
          </div>
        </nav>
        <div className="door">
          <h1 className="sr-only">New project</h1>
          <NewProject />
        </div>
        <footer>
          <Credit />
        </footer>
      </main>
    </div>
  );
}
