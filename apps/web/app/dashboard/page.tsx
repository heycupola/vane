import { getCloudflareContext } from "@opennextjs/cloudflare";
import { Mark } from "@repo/ui/components/vane";
import Link from "next/link";
import { Band } from "@/components/band";
import { ActionForm, SubmitButton } from "@/components/form";
import { requireUser } from "@/lib/auth";
import { listProjects } from "@/lib/db";
import { LABELS, overallStatus } from "@/lib/status";
import { createProject } from "./actions";

export default async function Projects() {
  const user = await requireUser();
  const projects = await listProjects(user.id);
  const root = getCloudflareContext().env.ROOT_DOMAIN;
  const services = projects.flatMap((project) => project.services);

  return (
    <>
      {/* The worst weather over any of the projects. With nothing to watch, the sky is clear. */}
      <Band status={services.length > 0 ? overallStatus(services) : "up"}>
        <h1 className="display text-[2.75rem]">Projects</h1>
      </Band>

      <main className="sp-wrap projects pt-10 pb-24">
        <div className="head label" aria-hidden="true">
          <span>Project</span>
          <span className="max-[72rem]:hidden">Address</span>
          <span className="max-[72rem]:hidden">Services</span>
          <span className="max-[72rem]:hidden">Status</span>
        </div>
        <ul>
          {projects.map((project) => {
            const status = overallStatus(project.services);
            return (
              <li key={project.id}>
                <Link href={`/dashboard/${project.slug}`} className="row">
                  <span className="sp-n truncate">{project.name}</span>
                  <span className="data truncate text-soft">
                    {project.domain_status === "active"
                      ? project.domain
                      : `${project.slug}.${root}`}
                  </span>
                  <span className="data">{project.services.length}</span>
                  <span className="sp-state" data-status={status}>
                    <Mark />
                    {LABELS[status]}
                  </span>
                </Link>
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
          <SubmitButton className="button col-start-4 justify-self-end max-[72rem]:col-start-2">
            Create project
          </SubmitButton>
        </ActionForm>
      </main>
    </>
  );
}
