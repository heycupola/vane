import { DESIGNS, HISTORY_DAYS } from "@repo/db";
import { BILLING, EXTRA_DOMAIN, PLAN } from "@/lib/plan";
import { DESCRIPTION, REPO_URL, SITE_URL, SUPPORT_EMAIL } from "@/lib/site";

export const dynamic = "force-static";

/** The landing page in plain words, for AI assistants. See https://llmstxt.org. */
export function GET() {
  return new Response(
    `# Vane

> ${DESCRIPTION}

- Checks: every URL is requested once a minute. Two failed tries in a row mark it down.
- Manual override: any service can be set to operational, degraded or down by hand.
- Address: every project gets an address on this site and can have custom domains, with their certificates.
- History: ${HISTORY_DAYS} days of uptime and incidents, written by the checks.
- Notices: the owner can post planned maintenance or word on an incident, with a start and an end.
- Alerts: a Slack, Discord or other webhook hears when a service changes status.
- Every status page has an Atom feed and a badge for a README.
- JSON: every status page has its status at /api/v2/summary.json and /api/v2/status.json under its own address, in the format of Statuspage. Example: ${SITE_URL}/s/<slug>/api/v2/summary.json. page.updated_at is the time of the last check; if it is more than a few minutes old, the checks have stopped.
- Look: a project can show a picture, a description and a link, and wear one of ${DESIGNS.length + 1} designs.
- Status pages are a single HTML file with no JavaScript.
- Status is shown by direction as well as colour: up, leaning, flat.
- Sign-in is with GitHub.
${BILLING ? `- Hosting costs $${PLAN.price} a year for up to ${PLAN.services} services and a custom domain. Each extra domain is $${EXTRA_DOMAIN.price} a year. Setting up is free; pages go live once paid.\n` : ""}- The code is MIT licensed and runs on Cloudflare Workers and D1, so it can be self-hosted.

## Links

- [Website](${SITE_URL}/)
- [Source code and documentation](${REPO_URL})
- [Self-hosting guide](${REPO_URL}/blob/main/DEPLOY.md)
${BILLING ? `- [Privacy](${SITE_URL}/privacy)\n- [Terms](${SITE_URL}/terms)\n- [Refunds](${SITE_URL}/refunds)\n- Support: ${SUPPORT_EMAIL}\n` : ""}`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
