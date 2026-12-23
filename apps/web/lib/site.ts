import { getCloudflareContext } from "@opennextjs/cloudflare";
import { HISTORY_DAYS } from "@repo/db";

export const REPO_URL = "https://github.com/heycupola/vane";
export const CUPOLA_URL = "https://cupo.la";

export const TITLE = "Vane: open source status pages";
export const DESCRIPTION = `Vane is an open source status page. It checks your services every minute and shows ${HISTORY_DAYS} days of uptime and incidents on your own domain.`;

/**
 * This copy of the site, as wrangler.jsonc describes it. Pages rendered at build time read it
 * too, so the deploy scripts name the environment in NEXT_DEV_WRANGLER_ENV.
 */
export async function getSite() {
  const { env } = await getCloudflareContext({ async: true });
  return {
    url: new URL(env.BETTER_AUTH_URL).origin,
    searchable: env.SEARCHABLE === "true",
    googleVerification: env.GOOGLE_SITE_VERIFICATION,
  };
}
