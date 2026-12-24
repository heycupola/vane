import { DESIGNS } from "@repo/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Designer } from "@/components/designer";
import { PlanNotice } from "@/components/plan-notice";
import { requireUser } from "@/lib/auth";
import { getProject, today } from "@/lib/db";
import { pictureUrl } from "@/lib/domains";
import { previewRow, SAMPLE } from "@/lib/preview";
import { currentStatus } from "@/lib/status";

type Props = { params: Promise<{ slug: string }> };

/** As many services as the top of a status page has room for. */
const ROWS = 3;

/** A time as a status page words it: Dec 23, 14:00 UTC. */
const TIME = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Design · ${(await params).slug}` };
}

/** How the status page looks, tried out on a picture of it before any of it is public. */
export default async function DesignPage({ params }: Props) {
  const user = await requireUser();
  const found = await getProject(user.id, (await params).slug);
  if (!found) notFound();
  const { project, services, days } = found;
  const sample = services.length === 0;

  return (
    <>
      <PlanNotice />
      <main className="sp-wrap pt-10 pb-10">
        <Designer
          project={project.id}
          name={project.name}
          saved={{
            // A design that is no longer offered is the first one, as it is on the status page.
            design: DESIGNS.find((key) => key === project.design) ?? null,
            description: project.description ?? "",
            link: project.link ?? "",
            picture: pictureUrl(project),
          }}
          rows={
            sample
              ? SAMPLE
              : services
                  .slice(0, ROWS)
                  .map(({ id, name }) => previewRow(name, days.get(id) ?? [], today()))
          }
          statuses={sample ? SAMPLE.map(() => "up") : services.map(currentStatus)}
          sample={sample}
          // Checks run every minute, so the last one was about now.
          checked={`${TIME.format(Date.now())} UTC`}
        />
      </main>
    </>
  );
}
