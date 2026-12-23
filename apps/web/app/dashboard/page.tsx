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
      <h1 className="display text-[2.75rem]">Projects</h1>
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

      {projects.length === 0 ? (
        <p className="card mt-6 px-5 py-12 text-center text-soft">
          No projects yet. Name the first one above.
        </p>
      ) : (
        <ul className="card mt-6 overflow-hidden">
          {projects.map((project) => {
            const status = overallStatus(project.services);
            const count = project.services.length;
            return (
              <li key={project.id} className="border-t border-line first:border-t-0">
                <Link
                  href={`/dashboard/${project.slug}`}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-ink/[0.03]"
                >
                  <Vane status={status} label={LABELS[status]} className="size-5" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{project.name}</span>
                    <span className="block truncate text-[0.8125rem] text-soft">
                      {project.domain_status === "active"
                        ? project.domain
                        : `${project.slug}.${root}`}
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-soft">
                    {count} {count === 1 ? "service" : "services"}
                  </span>
                  <svg
                    viewBox="0 0 16 16"
                    className="size-4 text-none transition group-hover:translate-x-0.5 group-hover:text-ink"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d="M6 3.5 10.5 8 6 12.5" />
                  </svg>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
