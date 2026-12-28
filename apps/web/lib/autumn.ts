import { getCloudflareContext } from "@opennextjs/cloudflare";
import { EXTRA_DOMAIN, PLAN } from "@/lib/plan";

/**
 * Payments through Autumn, which runs on Stripe. We call its API directly: its SDK answers with an
 * empty customer when Autumn cannot be reached, which would read as "has not paid".
 */

type Customer = {
  subscriptions: { plan_id: string; status: string; past_due: boolean }[];
  /** What was bought of each feature. One that never was is not in it. */
  balances?: Record<string, { granted: number }>;
};

/**
 * Whether an account has paid, and for how many domains on top of the plan. `overdue` is one that
 * has the plan and a payment for it that failed.
 */
export type Account = { paid: boolean; overdue: boolean; domains: number };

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

const extraDomains = ({ balances }: Customer) => balances?.[EXTRA_DOMAIN.feature]?.granted ?? 0;

const holds = ({ subscriptions }: Customer, plan: string) =>
  subscriptions.some(({ plan_id }) => plan_id === plan);

/** What someone who has been to checkout has. A plan with something overdue is not paid. */
export async function getAccount(userId: string): Promise<Account> {
  const customer = await call<Customer>("customers.get", { customer_id: userId });
  const plan = hosted(customer);
  // Domains are no use without the plan, so nobody goes on paying for them after it has ended.
  if (!holds(customer, PLAN.id) && holds(customer, EXTRA_DOMAIN.id)) {
    await call("billing.update", {
      customer_id: userId,
      plan_id: EXTRA_DOMAIN.id,
      cancel_action: "cancel_immediately",
    }).catch(console.error);
  }
  const overdue = plan?.past_due ?? false;
  return { paid: plan !== undefined && !overdue, overdue, domains: extraDomains(customer) };
}

/**
 * Changes how many domains someone pays for on top of the plan. The first time goes through
 * checkout. After that Autumn charges the card it has, or takes what is left of the year off the
 * next bill, so whoever calls this has asked first. Answers with where to send someone, if they
 * have to do anything.
 */
export async function setDomains(
  userId: string,
  domains: number,
  /** Where checkout sends people back to, once they have paid and when they give up. */
  back: { paid: string; cancelled: string },
): Promise<string | null> {
  const customer = await call<Customer>("customers.get", { customer_id: userId });
  const order = {
    customer_id: userId,
    plan_id: EXTRA_DOMAIN.id,
    feature_quantities: [{ feature_id: EXTRA_DOMAIN.feature, quantity: domains }],
  };
  const { payment_url } = holds(customer, EXTRA_DOMAIN.id)
    ? await call<{ payment_url: string | null }>("billing.update", {
        ...order,
        redirect_mode: "if_required",
      })
    : await call<{ payment_url: string | null }>("billing.attach", {
        ...order,
        success_url: back.paid,
        redirect_mode: "always",
        checkout_session_params: { cancel_url: back.cancelled },
      });
  return payment_url;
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
