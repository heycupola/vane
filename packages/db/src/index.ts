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
  /** A line about the project, under its name on the status page. */
  description: string | null;
  /** Where the project itself lives. */
  link: string | null;
  /** The design its status page wears. Without one it is the first, Meridian. */
  design: Design | null;
  /** When its picture was last set. The picture is in `logos`, and the edge worker serves it. */
  logo_at: number | null;
  /** The webhook that hears when a service changes status. Whoever has it can post there. */
  alert_url: string | null;
  /** Whether the owner gets an email about it too. */
  alert_email: 0 | 1;
  created_at: number;
};

/** An address of a project's own for its status page. */
export type Domain = {
  domain: string;
  project_id: string;
  /** Cloudflare custom hostname id. */
  hostname_id: string | null;
  status: DomainStatus;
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

/** What the owner tells visitors, until `ends_at` or until it is removed. */
export type Notice = {
  id: string;
  project_id: string;
  text: string;
  starts_at: number;
  ends_at: number | null;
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

/**
 * The designs a status page can choose instead of the one it starts with, in the order the
 * dashboard shows them. Each is a stylesheet in packages/ui/src/styles/designs, and the edge
 * worker has the same list.
 */
export const DESIGNS = [
  "daybreak",
  "morning",
  "afterglow",
  "blue-hour",
  "polar",
  "lagoon",
  "harbour",
  "alpine",
  "vardar",
  "pearl",
  "midnight",
  "aurora",
  "stratosphere",
  "noctilucent",
  "radar",
  "blueprint",
  "isobar",
  "almanac",
  "field",
  "bare",
] as const;

export type Design = (typeof DESIGNS)[number];

/** What a design is called. The one every page starts with has no key. */
export function designName(design: Design | null): string {
  if (!design) return "Meridian";
  return design[0]?.toUpperCase() + design.slice(1).replace("-", " ");
}
