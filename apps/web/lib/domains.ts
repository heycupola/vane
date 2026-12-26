import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { DomainStatus, Project } from "@repo/db";
import type { ProjectWithAddress } from "@/lib/db";

/**
 * Custom domains through Cloudflare for SaaS: we register the hostname on our zone, the
 * customer points a CNAME at us, and Cloudflare issues the certificate.
 */

type Hostname = { id: string; hostname: string; status: string; ssl?: { status?: string } };

/** Where a project's status page is, without the scheme: its own domain, or a path of ours. */
export function pageAddress(project: Pick<ProjectWithAddress, "slug" | "address">): string {
  return project.address ?? `${getCloudflareContext().env.ROOT_DOMAIN}/s/${project.slug}`;
}

/** The same address as a link. Only a page on this machine is without a certificate. */
export function pageUrl(project: Pick<ProjectWithAddress, "slug" | "address">): string {
  const address = pageAddress(project);
  return `${address.startsWith("localhost") ? "http" : "https"}://${address}`;
}

/**
 * Where a project's picture is, or null without one. It comes from where the status page does, so
 * it is the one its visitors see.
 */
export function pictureUrl(
  project: Pick<ProjectWithAddress, "id" | "slug" | "address" | "logo_at">,
): string | null {
  if (!project.logo_at) return null;
  return `${new URL(pageUrl(project)).origin}/_vane/logo/${project.id}?v=${project.logo_at}`;
}

/**
 * Where a project's domain has to point. Each project has its own target, built from an id that is
 * never reused, so a record left behind by one customer cannot be picked up by another.
 */
export function domainTarget(project: Pick<Project, "id">): string {
  return `${project.id}.${getCloudflareContext().env.ROOT_DOMAIN}`;
}

/** Whether the public DNS has a CNAME from `domain` to `target`. */
export async function pointsAt(domain: string, target: string): Promise<boolean> {
  const response = await fetch(
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=CNAME`,
    { headers: { Accept: "application/dns-json" } },
  );
  if (!response.ok) throw new Error(`DNS lookup for ${domain} failed: ${response.status}`);
  const { Answer: answers = [] } = (await response.json()) as { Answer?: { data: string }[] };
  return answers.some(({ data }) => data.replace(/\.$/, "").toLowerCase() === target);
}

export function domainsEnabled(): boolean {
  const { env } = getCloudflareContext();
  return env.DOMAINS === "pretend" || Boolean(env.CLOUDFLARE_API_TOKEN && env.CLOUDFLARE_ZONE_ID);
}

async function call<T>(path: string, init: { method?: string; body?: string } = {}) {
  const { env } = getCloudflareContext();
  if (env.DOMAINS === "pretend") {
    const result = { id: "pretend", status: "active", ssl: { status: "active" } };
    return { ok: true as const, result: result as T };
  }
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/zones/${env.CLOUDFLARE_ZONE_ID}/custom_hostnames${path}`,
    {
      ...init,
      headers: {
        Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json",
      },
    },
  );
  const body = (await response.json().catch(() => null)) as {
    success: boolean;
    result: T;
    errors?: { code: number; message: string }[];
  } | null;
  if (!body?.success) {
    const reason = body?.errors?.map((e) => `${e.code} ${e.message}`).join(", ");
    return { ok: false as const, status: response.status, reason: reason ?? "no reason given" };
  }
  return { ok: true as const, result: body.result };
}

/** Registers a hostname and returns its id. Picks up one left behind by an earlier attempt. */
export async function createHostname(hostname: string): Promise<string> {
  const created = await call<Hostname>("", {
    method: "POST",
    body: JSON.stringify({ hostname, ssl: { method: "http", type: "dv" } }),
  });
  if (created.ok) return created.result.id;

  const existing = await call<Hostname[]>(`?hostname=${encodeURIComponent(hostname)}`);
  const match = existing.ok && existing.result.find((item) => item.hostname === hostname);
  if (match) return match.id;
  throw new Error(`Cloudflare refused ${hostname}: ${created.reason}`);
}

export async function hostnameStatus(id: string): Promise<DomainStatus> {
  const found = await call<Hostname>(`/${id}`);
  if (!found.ok) throw new Error(`Could not read hostname ${id}: ${found.reason}`);
  const { status, ssl } = found.result;
  return status === "active" && ssl?.status === "active" ? "active" : "pending";
}

export async function deleteHostname(id: string): Promise<void> {
  const deleted = await call(`/${id}`, { method: "DELETE" });
  if (!deleted.ok && deleted.status !== 404) {
    throw new Error(`Could not delete hostname ${id}: ${deleted.reason}`);
  }
}
