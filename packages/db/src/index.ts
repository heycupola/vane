/** What a service is doing right now. `unknown` means it has not been checked yet. */
export type Status = "up" | "degraded" | "down" | "unknown";

/** A status someone set by hand. It wins over the automatic check until cleared. */
export type Override = Exclude<Status, "unknown">;

export type DomainStatus = "pending" | "active";

export type Project = {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  domain: string | null;
  /** Cloudflare custom hostname id. */
  domain_id: string | null;
  domain_status: DomainStatus | null;
  domain_at: number | null;
  created_at: number;
};

export type Service = {
  id: string;
  project_id: string;
  name: string;
  /** Services without a URL are never fetched; their status is the override, or `up`. */
  url: string | null;
  override: Override | null;
  status: Status;
  created_at: number;
};

/** One row per service per UTC day. `day` counts days since the Unix epoch. */
export type Day = {
  service_id: string;
  day: number;
  up: number;
  degraded: number;
  down: number;
};

/** Days shown on a status page. The edge worker uses the same number. */
export const HISTORY_DAYS = 90;
