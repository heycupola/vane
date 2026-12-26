import { DESIGNS } from "@repo/db";
import { Mark } from "@repo/ui/components/vane";
import { type ReactNode, Suspense } from "react";
import { Band } from "@/components/band";
import { Tabs } from "@/components/tabs";
import { requireUser } from "@/lib/auth";
import { getPlan, isLive } from "@/lib/billing";
import { getProject } from "@/lib/db";
import { pageAddress, pageUrl } from "@/lib/domains";
import { LABELS, overallStatus } from "@/lib/status";

type Props = { params: Promise<{ slug: string }>; children: ReactNode };

/**
 * A project: its band, and under it one of its pages. The band is the same over all of them, so
 * it stays where it is when the page under it changes.
 */
export default async function ProjectLayout({ params, children }: Props) {
  const { slug } = await params;
  const tabs = <Tabs slug={slug} />;
  return (
    <>
      {/*
        The band holds nothing back. Until it knows its project it keeps the place of its name,
        under the clear sky most projects have.
      */}
      <Suspense
        fallback={
          <Band status="up" inside tabs={tabs}>
            {/* Short enough to stand side by side on a phone, as a short name and its address do. */}
            <p className="display text-[2.75rem]">
              <i className="wait w-28" />
            </p>
            <p className="data pb-1.5">
              <i className="wait w-40" />
            </p>
          </Band>
        }
      >
        <ProjectBand slug={slug} tabs={tabs} />
      </Suspense>
      {children}
    </>
  );
}

async function ProjectBand({ slug, tabs }: { slug: string; tabs: ReactNode }) {
  const user = await requireUser();
  const found = await getProject(user.id, slug);
  // The page under the band is the one to say that there is no such project.
  if (!found) return null;
  const { project, services } = found;
  const status = overallStatus(services);
  const live = isLive(await getPlan(user.id));
  // A design that is no longer offered is the first one, as it is on the status page.
  const design = DESIGNS.find((key) => key === project.design) ?? null;

  return (
    <Band status={status} design={design} inside tabs={tabs}>
      <h1 className="display min-w-0 text-[2.75rem] wrap-anywhere">{project.name}</h1>
      {!live ? (
        // There is no page at the address yet, so it leads nowhere.
        <p className="data min-w-0 truncate pb-1.5">{pageAddress(project)}</p>
      ) : (
        <a
          href={pageUrl(project)}
          target="_blank"
          rel="noreferrer"
          className="data link flex min-w-0 items-center gap-2.5 pb-1.5 font-normal"
        >
          <Mark status={status} label={LABELS[status]} className="text-[1.125rem]" />
          <span className="truncate">{pageAddress(project)}</span>
        </a>
      )}
    </Band>
  );
}
