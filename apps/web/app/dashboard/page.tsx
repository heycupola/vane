import { DESIGNS } from "@repo/db";
import { Rig } from "@repo/ui/components/vane";
import { redirect } from "next/navigation";
import { Band } from "@/components/band";
import { PageLink } from "@/components/page-link";
import { PlanNotice } from "@/components/plan-notice";
import { requireUser } from "@/lib/auth";
import { listProjects } from "@/lib/db";
import { pictureUrl } from "@/lib/domains";
import { currentStatus, headline, overallStatus } from "@/lib/status";

export default async function Projects({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const user = await requireUser();
  const projects = await listProjects(user.id);
  const { checkout } = await searchParams;
  // Without a project there is nothing to list, and one thing to do.
  if (projects.length === 0)
    redirect(checkout ? `/new?checkout=${encodeURIComponent(checkout)}` : "/new");
  const services = projects.flatMap((project) => project.services);

  return (
    <>
      {/* The worst weather over any of the projects. With nothing to watch, the sky is clear. */}
      <Band status={services.length > 0 ? overallStatus(services) : "up"}>
        <h1 className="display text-[2.75rem]">Projects</h1>
      </Band>
      <PlanNotice checkout={checkout} />

      <main className="sp-wrap pt-10 pb-24">
        <ul className="wall">
          {projects.map((project) => {
            const { status, text } = headline(project.services.map(currentStatus));
            const picture = pictureUrl(project);
            return (
              <li key={project.id}>
                <PageLink
                  href={`/dashboard/${project.slug}`}
                  className="sky pane"
                  data-status={status}
                  // A design that is no longer offered is the first one, as it is on the status page.
                  data-design={DESIGNS.find((key) => key === project.design)}
                >
                  <span className="who">
                    {picture && <img src={picture} alt="" width={24} height={24} />}
                    <span>{project.name}</span>
                  </span>
                  <Rig />
                  {/* What is up says so quietly. What is not is the loudest thing in its window. */}
                  <span className={status === "up" || status === "unknown" ? "say" : "say display"}>
                    {text}
                  </span>
                </PageLink>
              </li>
            );
          })}
          <li>
            <PageLink href="/new" className="pane new">
              New project
            </PageLink>
          </li>
        </ul>
      </main>
    </>
  );
}
