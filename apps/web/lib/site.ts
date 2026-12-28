import { HISTORY_DAYS } from "@repo/db";

export const REPO_URL = "https://github.com/heycupola/vane";
export const CUPOLA_URL = "https://cupo.la";
export const SUPPORT_EMAIL = "hello@cupo.la";
/** Who runs the hosted copy, as the policies name it. */
export const OPERATOR =
  "Cupola Labs, LLC, 131 Continental Dr, Suite 305, Newark, DE 19713, United States";

export const TITLE = "Vane: open source status pages";
export const DESCRIPTION = `Vane is an open source status page. It checks your services every minute and shows ${HISTORY_DAYS} days of uptime and incidents on your own domain.`;

/** This copy of the site. next.config.ts reads these from wrangler.jsonc at build time. */
export const SITE_URL = process.env.SITE_URL ?? "";
export const SEARCHABLE = process.env.SEARCHABLE === "true";
export const GOOGLE_SITE_VERIFICATION = process.env.GOOGLE_SITE_VERIFICATION || undefined;
