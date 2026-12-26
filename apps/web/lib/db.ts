import { getCloudflareContext } from "@opennextjs/cloudflare";
import { type Day, HISTORY_DAYS, type Notice, type Project, type Service } from "@repo/db";
import { cache } from "react";

export function db() {
  return getCloudflareContext().env.DB;
}

export const now = () => Math.floor(Date.now() / 1000);
export const today = () => Math.floor(Date.now() / 86_400_000);

export type ProjectWithServices = Project & { services: Service[] };

export async function listProjects(userId: string): Promise<ProjectWithServices[]> {
  const [projects, services] = await db().batch([
    db().prepare("SELECT * FROM projects WHERE user_id = ? ORDER BY created_at").bind(userId),
    db()
      .prepare(
        `SELECT services.* FROM services JOIN projects ON projects.id = services.project_id
         WHERE projects.user_id = ? ORDER BY services.created_at, services.id`,
      )
      .bind(userId),
  ]);
  const byProject = Map.groupBy((services?.results ?? []) as Service[], (s) => s.project_id);
  return ((projects?.results ?? []) as Project[]).map((project) => ({
    ...project,
    services: byProject.get(project.id) ?? [],
  }));
}

/**
 * A project with what its pages show. The band over a page and the page under it both ask, and
 * the answer to the first is the answer to the second.
 */
export const getProject = cache(async (userId: string, slug: string) => {
  // Everything in one trip to the database, so each query finds the project by itself.
  const [projects, services, days, notices] = await db().batch([
    db().prepare("SELECT * FROM projects WHERE slug = ? AND user_id = ?").bind(slug, userId),
    db()
      .prepare(
        `SELECT services.* FROM services JOIN projects ON projects.id = services.project_id
         WHERE projects.slug = ? AND projects.user_id = ?
         ORDER BY services.created_at, services.id`,
      )
      .bind(slug, userId),
    db()
      .prepare(
        `SELECT days.* FROM projects JOIN services ON services.project_id = projects.id
         JOIN days ON days.service_id = services.id
         WHERE projects.slug = ? AND projects.user_id = ? AND days.day > ?`,
      )
      .bind(slug, userId, today() - HISTORY_DAYS),
    db()
      .prepare(
        `SELECT notices.* FROM notices JOIN projects ON projects.id = notices.project_id
         WHERE projects.slug = ? AND projects.user_id = ?
           AND (notices.ends_at IS NULL OR notices.ends_at > ?)
         ORDER BY notices.starts_at, notices.created_at`,
      )
      .bind(slug, userId, now()),
  ]);
  const project = (projects?.results as Project[] | undefined)?.[0];
  if (!project) return null;

  return {
    project,
    services: (services?.results ?? []) as Service[],
    days: Map.groupBy((days?.results ?? []) as Day[], (day) => day.service_id),
    notices: (notices?.results ?? []) as Notice[],
  };
});

/** How many projects of an account have a domain, connected or on its way. */
export async function countDomains(userId: string): Promise<number> {
  const row = await db()
    .prepare("SELECT count(*) AS n FROM projects WHERE user_id = ? AND domain IS NOT NULL")
    .bind(userId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}
