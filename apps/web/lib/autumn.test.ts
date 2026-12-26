import { afterEach, expect, mock, test } from "bun:test";

mock.module("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: { AUTUMN_SECRET_KEY: "am_sk_test_1" } }),
}));
const { billingUrl, hasPaid, isSigned } = await import("./autumn");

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
  expect(await hasPaid("u1")).toBe(true);
  for (let left = 4; left > 0; left--) expect(await hasPaid("u1")).toBe(false);
});

test("does not take an outage for someone who has not paid", async () => {
  autumn({ status: 503, body: {} });
  expect(hasPaid("u1")).rejects.toThrow("503");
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
