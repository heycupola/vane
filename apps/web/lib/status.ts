import type { Service, Status } from "@repo/db";

export const LABELS: Record<Status, string> = {
  up: "Operational",
  degraded: "Degraded",
  down: "Down",
  unknown: "Not checked yet",
};

export const currentStatus = (service: Pick<Service, "override" | "status">): Status =>
  service.override ?? service.status;

/** The worst status among the services. */
export function overallStatus(services: Pick<Service, "override" | "status">[]): Status {
  const statuses = new Set(services.map(currentStatus));
  return (["down", "degraded", "up"] as const).find((s) => statuses.has(s)) ?? "unknown";
}

/**
 * What a status page says at its top, and the weather it says it in, from the statuses of its
 * services. The rule is `headline` in apps/edge/src/page.rs. Change both.
 */
export function headline(statuses: Status[]): { status: Status; text: string } {
  const down = statuses.filter((status) => status === "down").length;
  if (statuses.length === 0) return { status: "unknown", text: "No services yet" };
  if (down === statuses.length) return { status: "down", text: "All systems down" };
  if (down > 0) return { status: "down", text: "Some systems are down" };
  if (statuses.includes("degraded")) {
    return { status: "degraded", text: "Some systems are degraded" };
  }
  if (statuses.includes("up")) return { status: "up", text: "All systems operational" };
  return { status: "unknown", text: "Waiting for the first check" };
}
