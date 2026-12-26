import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  type Day,
  type Domain,
  HISTORY_DAYS,
  type Notice,
  type Project,
  type Service,
} from "@repo/db";
import { cache } from "react";
import { PLAN } from "@/lib/plan";

export function db() {
  return getCloudflareContext().env.DB;
}

export const now = () => Math.floor(Date.now() / 1000);
export const today = () => Math.floor(Date.now() / 86_400_000);

/**
 * Whether a domain is among those its owner pays for: the one in the plan and those bought on top
 * of it, oldest first. The others wait until they are paid for. `apps/edge` asks the same.
 */
const COVERED = `NOT EXISTS (SELECT 1 FROM projects AS mine
  JOIN plans ON plans.user_id = mine.user_id
  WHERE mine.id = domains.project_id AND plans.paid = 1 AND ${PLAN.domains} + plans.domains < (
    SELECT count(*) FROM domains AS other JOIN projects AS theirs ON theirs.id = other.project_id
    WHERE theirs.user_id = mine.user_id
      AND (other.created_at, other.domain) <= (domains.created_at, domains.domain)))`;

/** A project with the domain its status page is at: the oldest of its own that works. */
const PROJECT = `SELECT projects.*,
  (SELECT domain FROM domains
   WHERE project_id = projects.id AND status = 'active' AND ${COVERED}
   ORDER BY created_at, domain LIMIT 1) AS address
  FROM projects`;

export type ProjectWithAddress = Project & { address: string | null };
export type ProjectWithServices = ProjectWithAddress & { services: Service[] };
/** `covered` is 0 for a domain nobody pays for any more. */
export type ProjectDomain = Domain & { covered: 0 | 1 };

export async function listProjects(userId: string): Promise<ProjectWithServices[]> {
  const [projects, services] = await db().batch([
    db().prepare(`${PROJECT} WHERE user_id = ? ORDER BY created_at`).bind(userId),
    db()
      .prepare(
        `SELECT services.* FROM services JOIN projects ON projects.id = services.project_id
         WHERE projects.user_id = ? ORDER BY services.created_at, services.id`,
      )
      .bind(userId),
  ]);
  const byProject = Map.groupBy((services?.results ?? []) as Service[], (s) => s.project_id);
  return ((projects?.results ?? []) as ProjectWithAddress[]).map((project) => ({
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
  const [projects, services, days, notices, domains] = await db().batch([
    db().prepare(`${PROJECT} WHERE slug = ? AND user_id = ?`).bind(slug, userId),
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
    db()
      .prepare(
        `SELECT domains.*, ${COVERED} AS covered
         FROM domains JOIN projects ON projects.id = domains.project_id
         WHERE projects.slug = ? AND projects.user_id = ?
         ORDER BY domains.created_at, domains.domain`,
      )
      .bind(slug, userId),
  ]);
  const project = (projects?.results as ProjectWithAddress[] | undefined)?.[0];
  if (!project) return null;

  return {
    project,
    services: (services?.results ?? []) as Service[],
    days: Map.groupBy((days?.results ?? []) as Day[], (day) => day.service_id),
    notices: (notices?.results ?? []) as Notice[],
    domains: (domains?.results ?? []) as ProjectDomain[],
  };
});

/** How many domains the projects of an account have together, connected or on their way. */
export async function countDomains(userId: string): Promise<number> {
  const row = await db()
    .prepare(
      "SELECT count(*) AS n FROM domains JOIN projects ON projects.id = project_id WHERE user_id = ?",
    )
    .bind(userId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}
