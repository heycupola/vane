import { Mark } from "@repo/ui/components/vane";
import type { ReactNode } from "react";
import { openBilling } from "@/app/dashboard/actions";
import { Confirming, Once } from "@/components/checkout";
import { ActionForm, SubmitButton } from "@/components/form";
import { requireUser } from "@/lib/auth";
import { getPlan, isLive, paymentsOpen } from "@/lib/billing";
import { GRACE_DAYS, INCLUDES, PLAN } from "@/lib/plan";

const date = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", timeZone: "UTC" });

/**
 * What an account has to know about its plan: how its pages go public, when they stop being so,
 * and how a visit to checkout ended. An account that has paid sees nothing else here.
 */
export async function PlanNotice({
  checkout,
  connecting = false,
  first = false,
}: {
  /** How checkout ended, from the address it sends people back to. */
  checkout?: string;
  /** Whether the page goes on to connect what was paid for, and then says so itself. */
  connecting?: boolean;
  /** Whether there is no project yet, and so nothing to put online. */
  first?: boolean;
}) {
  const plan = await getPlan((await requireUser()).id);

  // "domain-2": the second domain on top of the plan was just paid for.
  const domains = Number(checkout?.match(/^domain-(\d+)$/)?.[1] ?? 0);
  if (plan.paid && domains > plan.domains) return <Bar lead={<Confirming domains={domains} />} />;
  if (plan.paid && checkout === "cancelled") {
    return (
      <Bar lead="Payment not completed. You have not been charged.">
        <Once />
      </Bar>
    );
  }

  if (plan.paid) {
    const forDomain = domains > 0 || checkout === "received";
    if (checkout !== "paid" && checkout !== "confirming" && !forDomain) return null;
    return (
      <Bar
        lead={
          <>
            <Mark status="up" className="mr-2 inline-block align-[-0.1em]" />
            Payment received.
          </>
        }
      >
        {forDomain
          ? null
          : first
            ? "Your status page goes online as soon as you create it."
            : "Your status pages are online. For receipts or to cancel, open Billing below."}
        {/* A new one each time, so a second payment in one visit is taken out as well. */}
        {!connecting && <Once key={crypto.randomUUID()} />}
      </Bar>
    );
  }
  if (checkout === "confirming") return <Bar lead={<Confirming />} />;

  const open = paymentsOpen();
  const live = isLive(plan);
  if (first) {
    return (
      <Bar lead="Setting up is free.">
        ${PLAN.price} a year puts all your projects online, with {INCLUDES}.
        {!open && " Payment is not available yet."}
      </Bar>
    );
  }
  const cancelled = checkout === "cancelled";
  return (
    <Bar
      lead={
        cancelled
          ? "Payment not completed. You have not been charged."
          : !live
            ? "Your status pages are not public yet."
            : plan.liveUntil === Infinity
              ? "Your status pages are public."
              : `Your status pages go offline on ${date.format(plan.liveUntil * 1000)}.`
      }
      action={
        open && (
          <ActionForm action={openBilling}>
            <SubmitButton className="button">{live ? "Stay live" : "Go live"}</SubmitButton>
          </ActionForm>
        )
      }
    >
      ${PLAN.price} a year {live ? "keeps" : "puts"} all your projects online, with {INCLUDES}.
      {!open &&
        (plan.liveUntil === Infinity
          ? ` You have ${GRACE_DAYS} days to pay once payment is available.`
          : " Payment is not available yet.")}
      {cancelled && <Once />}
    </Bar>
  );
}

function Bar({
  lead,
  action,
  children,
}: {
  lead: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <aside className="border-b border-line" aria-label="Plan">
      <div className="sp-wrap flex min-h-18 flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4">
        <p role="status" className="max-w-[56rem] text-pretty">
          <span className="font-medium">{lead}</span>{" "}
          {children && <span className="text-soft">{children}</span>}
        </p>
        {action}
      </div>
    </aside>
  );
}
