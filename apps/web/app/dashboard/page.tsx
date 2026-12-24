import { Mark } from "@repo/ui/components/vane";
import { Band } from "@/components/band";
import { ActionForm, SubmitButton } from "@/components/form";
import { PageLink } from "@/components/page-link";
import { PlanNotice } from "@/components/plan-notice";
import { requireUser } from "@/lib/auth";
import { listProjects } from "@/lib/db";
import { pageAddress } from "@/lib/domains";
import { LABELS, overallStatus } from "@/lib/status";
import { createProject } from "./actions";

export default async function Projects({
  searchParams,
}: {
  searchParams: Promise<{ confirming?: string }>;
}) {
  const user = await requireUser();
  const projects = await listProjects(user.id);
  const services = projects.flatMap((project) => project.services);

  return (
    <>
      {/* The worst weather over any of the projects. With nothing to watch, the sky is clear. */}
      <Band status={services.length > 0 ? overallStatus(services) : "up"}>
        <h1 className="display text-[2.75rem]">Projects</h1>
      </Band>
      <PlanNotice confirming={(await searchParams).confirming !== undefined} />

      <main className="sp-wrap projects pt-10 pb-24">
        <ul>
          {projects.map((project) => {
            const status = overallStatus(project.services);
            return (
              <li key={project.id}>
                <PageLink href={`/dashboard/${project.slug}`} className="row">
                  <span className="sp-n truncate">{project.name}</span>
                  <span className="data truncate text-soft">{pageAddress(project)}</span>
                  <span className="sp-state" data-status={status}>
                    <Mark />
                    {LABELS[status]}
                  </span>
                </PageLink>
              </li>
            );
          })}
        </ul>
        <ActionForm action={createProject} className="row">
          <input
            name="name"
            required
            maxLength={60}
            placeholder={projects.length === 0 ? "Name your first project" : "Project name"}
            aria-label="Project name"
            autoComplete="off"
            className="field"
          />
          <SubmitButton className="button col-start-3 justify-self-end max-[72rem]:col-start-2">
            Create project
          </SubmitButton>
        </ActionForm>
      </main>
    </>
  );
}
