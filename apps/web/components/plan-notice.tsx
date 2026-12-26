import { openBilling } from "@/app/dashboard/actions";
import { ActionForm, SubmitButton } from "@/components/form";
import { requireUser } from "@/lib/auth";
import { getPlan, paymentsOpen } from "@/lib/billing";
import { now } from "@/lib/db";
import { GRACE_DAYS, PLAN } from "@/lib/plan";

const date = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", timeZone: "UTC" });

/** Says when an account's pages are not public, or soon will not be, and what to do about it. */
export async function PlanNotice({ confirming = false }: { confirming?: boolean }) {
  const { paid, liveUntil } = await getPlan((await requireUser()).id);
  if (paid) return null;
  const live = liveUntil > now();
  const open = paymentsOpen();
  const say = confirming
    ? "Confirming your payment. Reload in a minute."
    : !live
      ? "Not live."
      : liveUntil === Infinity
        ? "Live."
        : `Live until ${date.format(liveUntil * 1000)}.`;
  return (
    <aside className="border-b border-line" aria-label="Plan">
      <div className="sp-wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4">
        <p>
          <span className="font-medium">{say}</span>{" "}
          {!confirming && (
            <span className="text-soft">
              ${PLAN.price} a year, {PLAN.services} services, your own domain.
              {!open &&
                (liveUntil === Infinity
                  ? ` You have ${GRACE_DAYS} days to pay once payment is available.`
                  : " Payment is not available yet.")}
            </span>
          )}
        </p>
        {!confirming && open && (
          <ActionForm action={openBilling}>
            <SubmitButton className="button">{live ? "Stay live" : "Go live"}</SubmitButton>
          </ActionForm>
        )}
      </div>
    </aside>
  );
}
