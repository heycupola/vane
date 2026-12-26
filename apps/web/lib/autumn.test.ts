import { afterEach, expect, mock, test } from "bun:test";

mock.module("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: { AUTUMN_SECRET_KEY: "am_sk_test_1" } }),
}));
const { billingUrl, getAccount, isSigned, setDomains } = await import("./autumn");

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Answers each request in turn, and records what was asked. */
function autumn(...replies: { status?: number; body: unknown }[]) {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ path: new URL(url).pathname, body: JSON.parse(String(init.body)) });
    const reply = replies.shift();
    return Response.json(reply?.body, { status: reply?.status ?? 200 });
  }) as typeof fetch;
  return calls;
}

const customer = (...subscriptions: object[]) => ({ body: { id: "u1", subscriptions } });
const plan = { plan_id: "vane_hosted", status: "active", past_due: false };
const buyer = { id: "u1", name: "Ada", email: "ada@acme.com" };

test("has paid only with our plan, active and with nothing overdue", async () => {
  autumn(
    customer(plan),
    customer(),
    customer({ ...plan, past_due: true }),
    customer({ ...plan, status: "scheduled" }),
    customer({ ...plan, plan_id: "other" }),
  );
  expect((await getAccount("u1")).paid).toBe(true);
  for (let left = 4; left > 0; left--) expect((await getAccount("u1")).paid).toBe(false);
});

test("does not take an outage for someone who has not paid", async () => {
  autumn({ status: 503, body: {} });
  expect(getAccount("u1")).rejects.toThrow("503");
});

test("sends someone new to checkout", async () => {
  const calls = autumn(customer(), { body: { payment_url: "https://checkout.stripe.com/1" } });
  expect(await billingUrl(buyer, "https://vane.dev")).toBe("https://checkout.stripe.com/1");
  expect(calls[1]).toEqual({
    path: "/v1/billing.attach",
    body: {
      customer_id: "u1",
      plan_id: "vane_hosted",
      success_url: "https://vane.dev/api/autumn/return",
      redirect_mode: "always",
      checkout_session_params: { cancel_url: "https://vane.dev/dashboard?checkout=cancelled" },
    },
  });
});

test("sends someone with the plan to the portal, never to pay twice", async () => {
  const calls = autumn(customer({ ...plan, past_due: true }), {
    body: { url: "https://billing.stripe.com/1" },
  });
  expect(await billingUrl(buyer, "https://vane.dev")).toBe("https://billing.stripe.com/1");
  expect(calls.map(({ path }) => path)).toEqual([
    "/v1/customers.get_or_create",
    "/v1/billing.open_customer_portal",
  ]);
});

const back = { paid: "https://vane.dev/1", cancelled: "https://vane.dev/no" };
const domains = (quantity: number) => ({
  customer_id: "u1",
  plan_id: "vane_domain",
  feature_quantities: [{ feature_id: "domains", quantity }],
});

test("sells the first extra domain through checkout", async () => {
  const calls = autumn(customer(plan), { body: { payment_url: "https://checkout.stripe.com/2" } });
  expect(await setDomains("u1", 1, back)).toBe("https://checkout.stripe.com/2");
  expect(calls[1]).toEqual({
    path: "/v1/billing.attach",
    body: {
      ...domains(1),
      success_url: "https://vane.dev/1",
      redirect_mode: "always",
      checkout_session_params: { cancel_url: "https://vane.dev/no" },
    },
  });
});

test("changes the number of extra domains once there are some", async () => {
  const some = {
    body: {
      subscriptions: [plan, { ...plan, plan_id: "vane_domain" }],
      balances: { domains: { granted: 1 } },
    },
  };
  const calls = autumn(some, { body: { payment_url: null } }, some, {
    body: { payment_url: null },
  });
  expect(await setDomains("u1", 2, back)).toBeNull();
  expect(await setDomains("u1", 0, back)).toBeNull();
  expect(calls[1]).toEqual({
    path: "/v1/billing.update",
    body: { ...domains(2), redirect_mode: "if_required" },
  });
  expect(calls[3]?.body.feature_quantities).toEqual(domains(0).feature_quantities);
});

test("stops the payment for domains once the plan is gone, not while it is overdue", async () => {
  const extra = { ...plan, plan_id: "vane_domain" };
  let calls = autumn(customer(extra), { body: {} });
  expect((await getAccount("u1")).paid).toBe(false);
  expect(calls[1]).toEqual({
    path: "/v1/billing.update",
    body: { customer_id: "u1", plan_id: "vane_domain", cancel_action: "cancel_immediately" },
  });
  calls = autumn(customer({ ...plan, past_due: true }, extra));
  await getAccount("u1");
  expect(calls).toHaveLength(1);
});

test("accepts only recent webhooks signed with our secret", async () => {
  const secret = `whsec_${Buffer.from("a secret").toString("base64")}`;
  const sign = (body: string, at: number) => {
    const hash = new Bun.CryptoHasher("sha256", "a secret").update(`m1.${at}.${body}`);
    return new Headers({
      "svix-id": "m1",
      "svix-timestamp": String(at),
      "svix-signature": `v1,bm90IHRoaXMgb25l v1,${hash.digest("base64")}`,
    });
  };
  const now = Math.floor(Date.now() / 1000);
  expect(await isSigned(sign("{}", now), "{}", secret)).toBe(true);
  expect(await isSigned(sign("{}", now), "{ }", secret)).toBe(false);
  expect(await isSigned(sign("{}", now - 600), "{}", secret)).toBe(false);
  expect(await isSigned(sign("{}", now), "{}", "whsec_b3RoZXI=")).toBe(false);
  expect(await isSigned(new Headers(), "{}", secret)).toBe(false);
});
