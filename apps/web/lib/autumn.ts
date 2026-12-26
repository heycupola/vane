import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PLAN } from "@/lib/plan";

/**
 * Payments through Autumn, which runs on Stripe. We call its API directly: its SDK answers with an
 * empty customer when Autumn cannot be reached, which would read as "has not paid".
 */

type Customer = {
  subscriptions: { plan_id: string; status: string; past_due: boolean }[];
};

export type Buyer = { id: string; name: string; email: string };

async function call<T>(path: string, body: object): Promise<T> {
  const response = await fetch(`https://api.useautumn.com/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getCloudflareContext().env.AUTUMN_SECRET_KEY}`,
      "Content-Type": "application/json",
      "x-api-version": "2.8.0",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Autumn ${path} failed: ${response.status} ${await response.text()}`);
  }
  return (await response.json()) as T;
}

const hosted = ({ subscriptions }: Customer) =>
  subscriptions.find(({ plan_id, status }) => plan_id === PLAN.id && status === "active");

/** Whether someone who has been to checkout has a plan with nothing overdue. */
export async function hasPaid(userId: string): Promise<boolean> {
  const plan = hosted(await call<Customer>("customers.get", { customer_id: userId }));
  return plan !== undefined && !plan.past_due;
}

/**
 * Where to send someone about their plan: checkout, or, once they have the plan, the portal where
 * they change their card or cancel.
 */
export async function billingUrl(buyer: Buyer, origin: string): Promise<string> {
  const customer = await call<Customer>("customers.get_or_create", {
    customer_id: buyer.id,
    name: buyer.name,
    email: buyer.email,
  });
  if (hosted(customer)) {
    const { url } = await call<{ url: string }>("billing.open_customer_portal", {
      customer_id: buyer.id,
      return_url: `${origin}/dashboard`,
    });
    return url;
  }
  const paid = `${origin}/api/autumn/return`;
  const { payment_url } = await call<{ payment_url: string | null }>("billing.attach", {
    customer_id: buyer.id,
    plan_id: PLAN.id,
    success_url: paid,
    // Even with a card on file, nobody is charged before they have seen the price.
    redirect_mode: "always",
    // Passed on to Stripe, whose page has no way back without it.
    checkout_session_params: { cancel_url: `${origin}/dashboard?checkout=cancelled` },
  });
  return payment_url ?? paid;
}

const TOLERANCE_SECONDS = 5 * 60;

/** Whether a webhook was signed with our secret, the way Svix signs, in the last few minutes. */
export async function isSigned(headers: Headers, body: string, secret: string): Promise<boolean> {
  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signatures = headers.get("svix-signature");
  if (!id || !timestamp || !signatures) return false;
  // Written so that a timestamp that is not a number fails too.
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) <= TOLERANCE_SECONDS)) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    Buffer.from(secret.replace(/^whsec_/, ""), "base64"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signed = new TextEncoder().encode(`${id}.${timestamp}.${body}`);
  for (const signature of signatures.split(" ")) {
    const [version, value] = signature.split(",");
    if (version !== "v1" || !value) continue;
    if (await crypto.subtle.verify("HMAC", key, Buffer.from(value, "base64"), signed)) return true;
  }
  return false;
}
