/**
 * What hosting costs and what it includes. The landing page, the dashboard and `llms.txt` all say
 * it from here. `autumn.config.ts` sends the price to Autumn, so after changing it here, push it
 * there too. See DEPLOY.md.
 */
export const PLAN = {
  id: "vane_hosted",
  /** US dollars a year. */
  price: 19,
  projects: 20,
  /** In all projects together. */
  services: 20,
  domains: 1,
};

/** One more custom domain, on top of those in the plan. Autumn sells it as an add-on. */
export const EXTRA_DOMAIN = {
  id: "vane_domain",
  /** What Autumn counts them as. */
  feature: "domains",
  /** US dollars a year. */
  price: 5,
};

const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? "" : "s"}`;

/** What the price includes, in half a sentence. */
export const INCLUDES = `up to ${count(PLAN.services, "service")} and ${count(PLAN.domains, "custom domain")}`;

/** How long an account stays live after its plan ends or a payment fails. */
export const GRACE_DAYS = 7;

/** How long after a payment someone can have it back, no questions asked. */
export const REFUND_DAYS = 14;

/** Whether this copy charges for hosting. next.config.ts reads it from wrangler.jsonc. */
export const BILLING = process.env.BILLING === "true";
