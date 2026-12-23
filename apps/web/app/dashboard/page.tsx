import { getCloudflareContext } from "@opennextjs/cloudflare";
import { Vane } from "@repo/ui/components/vane";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/form";
import { requireUser } from "@/lib/auth";
import { listProjects } from "@/lib/db";
import { LABELS, overallStatus } from "@/lib/status";
import { createProject } from "./actions";

export default async function Projects() {
  const user = await requireUser();
  const projects = await listProjects(user.id);
  const root = getCloudflareContext().env.ROOT_DOMAIN;

  return (
    <>
      <h1 className="text-3xl font-[550] tracking-[-0.04em]">Projects</h1>
      <p className="mt-2 text-soft">Each project is one status page.</p>

      <div className="mt-8">
        <ActionForm action={createProject} className="flex gap-2">
          <input
            name="name"
            required
            maxLength={60}
            placeholder="Project name"
            aria-label="Project name"
            autoComplete="off"
            className="field"
          />
          <SubmitButton className="button">Create</SubmitButton>
        </ActionForm>
      </div>

      <ul className="mt-8 border-b border-line empty:hidden">
        {projects.map((project) => {
          const status = overallStatus(project.services);
          const count = project.services.length;
          return (
            <li key={project.id}>
              <Link
                href={`/dashboard/${project.slug}`}
                className="group flex items-center gap-4 border-t border-line py-4"
              >
                <Vane status={status} label={LABELS[status]} className="size-5" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                    {project.name}
                  </span>
                  <span className="block truncate text-[0.8125rem] text-soft">
                    {project.domain_status === "active"
                      ? project.domain
                      : `${project.slug}.${root}`}
                  </span>
                </span>
                <span className="text-soft">
                  {count} {count === 1 ? "service" : "services"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
