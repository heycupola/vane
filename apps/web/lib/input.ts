/** Names that would collide with our own hosts or mislead visitors. */
const RESERVED = new Set([
  "admin",
  "api",
  "app",
  "cname",
  "dashboard",
  "docs",
  "help",
  "login",
  "mail",
  "status",
  "support",
  "vane",
  "www",
]);

const HOST_LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/** The text of a form field, or null when it is empty or too long. */
export function text(value: FormDataEntryValue | null, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

/** Turns a project name into the end of its address, or null when nothing usable is left. */
export function slugify(name: string): string | null {
  const slug = name
    .toLowerCase()
    .replaceAll("ı", "i")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
  return slug && !RESERVED.has(slug) ? slug : null;
}

function isPublicHost(host: string): boolean {
  const labels = host.split(".");
  // A numeric last label means an IP address, which Workers cannot fetch.
  return (
    labels.length > 1 &&
    host.length <= 253 &&
    labels.every((label) => HOST_LABEL.test(label)) &&
    !/^\d+$/.test(labels.at(-1) ?? "")
  );
}

/** A URL we can check. People leave out the scheme, so assume https. */
export function parseUrl(value: string): string | null {
  const input = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  if (!URL.canParse(input)) return null;
  const url = new URL(input);
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || !isPublicHost(url.hostname)) return null;
  url.hash = "";
  return url.href;
}

/**
 * A hostname someone can point at us. Accepts a pasted URL. `zone` is the Cloudflare zone we run on:
 * registering one of its own hostnames could take over whatever else lives there.
 */
export function parseDomain(value: string, zone: string): string | null {
  const input = value.includes("://") ? value : `https://${value}`;
  if (!URL.canParse(input)) return null;
  const { hostname } = new URL(input);
  if (!isPublicHost(hostname)) return null;
  if (hostname === zone || hostname.endsWith(`.${zone}`)) return null;
  return hostname;
}
