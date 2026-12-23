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
