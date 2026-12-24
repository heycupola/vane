import { atmn, plan, webhook } from "atmn";
import { PLAN } from "./lib/plan";

/** Push this with `--safe`, which only adds what is missing. */
export default atmn({
  plans: [
    plan({
      planId: PLAN.id,
      versionSlug: "v1",
      active: true,
      name: "Vane, hosted",
      group: "vane",
      price: { amount: PLAN.price, interval: "year" },
    }),
  ],
  webhooks: [
    webhook({
      id: "vane",
      env: "sandbox",
      url: "https://vane-web-dev.canvardar.workers.dev/api/autumn",
      events: ["billing.updated"],
    }),
    webhook({
      id: "vane",
      env: "live",
      url: "https://vane.cupo.la/api/autumn",
      events: ["billing.updated"],
    }),
  ],
});
