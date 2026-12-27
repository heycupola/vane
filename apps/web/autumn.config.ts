import { atmn, feature, plan, webhook } from "atmn";
import { EXTRA_DOMAIN, PLAN } from "./lib/plan";

/** Push this with `--safe`, which only adds what is missing. */
export default atmn({
  features: [
    feature({
      featureId: EXTRA_DOMAIN.feature,
      name: "Extra custom domains",
      type: "metered",
      consumable: false,
    }),
  ],
  plans: [
    plan({
      planId: PLAN.id,
      versionSlug: "v1",
      active: true,
      name: "Vane, hosted",
      group: "vane",
      price: { amount: PLAN.price, interval: "year" },
    }),
    plan({
      planId: EXTRA_DOMAIN.id,
      versionSlug: "v1",
      active: true,
      name: "Vane, extra domain",
      addOn: true,
      items: [
        {
          featureId: EXTRA_DOMAIN.feature,
          included: 0,
          price: {
            amount: EXTRA_DOMAIN.price,
            billingUnits: 1,
            billingMethod: "prepaid",
            interval: "year",
          },
        },
      ],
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
