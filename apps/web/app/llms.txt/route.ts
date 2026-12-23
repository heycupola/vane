import { HISTORY_DAYS } from "@repo/db";
import { DESCRIPTION, getSite, REPO_URL } from "@/lib/site";

export const dynamic = "force-static";

/** The landing page in plain words, for AI assistants. See https://llmstxt.org. */
export async function GET() {
  const { url } = await getSite();
  return new Response(
    `# Vane

> ${DESCRIPTION}

- Checks: every URL is requested once a minute. Two failed tries in a row mark it down.
- Manual override: any service can be set to operational, degraded or down by hand.
- Address: every project gets a subdomain and can have one custom domain, with its certificate.
- History: ${HISTORY_DAYS} days of uptime and incidents, written by the checks.
- Status pages are a single HTML file with no JavaScript.
- Status is shown by direction as well as colour: up, leaning, flat.
- Sign-in is with GitHub.
- The code is MIT licensed and runs on Cloudflare Workers and D1, so it can be self-hosted.

## Links

- [Website](${url}/)
- [Source code and documentation](${REPO_URL})
- [Self-hosting guide](${REPO_URL}/blob/main/DEPLOY.md)
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
