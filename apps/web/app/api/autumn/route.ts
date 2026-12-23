import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isSigned } from "@/lib/autumn";
import { refreshPlan } from "@/lib/billing";

/** Autumn calls this when a plan starts, renews, fails to renew or ends. */
export async function POST(request: Request) {
  const secret = getCloudflareContext().env.AUTUMN_WEBHOOK_SECRET;
  const body = await request.text();
  if (!secret || !(await isSigned(request.headers, body, secret))) {
    return new Response("Invalid signature", { status: 401 });
  }
  // The event only says whose plan changed. What it is now, we ask, so order does not matter.
  const { data } = JSON.parse(body) as { data?: { customer_id?: unknown } };
  if (typeof data?.customer_id === "string") await refreshPlan(data.customer_id);
  return new Response(null, { status: 204 });
}
