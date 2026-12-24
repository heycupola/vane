import { getCloudflareContext } from "@opennextjs/cloudflare";
import { type Day, HISTORY_DAYS, type Notice, type Project, type Service } from "@repo/db";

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

export async function getProject(userId: string, slug: string) {
  const project = await db()
    .prepare("SELECT * FROM projects WHERE slug = ? AND user_id = ?")
    .bind(slug, userId)
    .first<Project>();
  if (!project) return null;

  const [services, days, notices] = await db().batch([
    db()
      .prepare("SELECT * FROM services WHERE project_id = ? ORDER BY created_at, id")
      .bind(project.id),
    db()
      .prepare(
        `SELECT days.* FROM services JOIN days ON days.service_id = services.id
         WHERE services.project_id = ? AND days.day > ?`,
      )
      .bind(project.id, today() - HISTORY_DAYS),
    db()
      .prepare(
        `SELECT * FROM notices WHERE project_id = ? AND (ends_at IS NULL OR ends_at > ?)
         ORDER BY starts_at, created_at`,
      )
      .bind(project.id, now()),
  ]);
  return {
    project,
    services: (services?.results ?? []) as Service[],
    days: Map.groupBy((days?.results ?? []) as Day[], (day) => day.service_id),
    notices: (notices?.results ?? []) as Notice[],
  };
}
