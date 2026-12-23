import { openBilling } from "@/app/dashboard/actions";
import { ActionForm, SubmitButton } from "@/components/form";
import { requireUser } from "@/lib/auth";
import { getPlan } from "@/lib/billing";
import { now } from "@/lib/db";
import { PLAN } from "@/lib/plan";

const date = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", timeZone: "UTC" });

/** Says when an account's pages are not public, or soon will not be, and what to do about it. */
export async function PlanNotice({ confirming = false }: { confirming?: boolean }) {
  const { paid, liveUntil } = await getPlan((await requireUser()).id);
  if (paid) return null;
  const live = liveUntil > now();
  return (
    <aside className="border-b border-line" aria-label="Plan">
      <div className="sp-wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4">
        <p>
          <span className="font-medium">
            {live
              ? `Live until ${date.format(liveUntil * 1000)}.`
              : confirming
                ? "Confirming your payment. Reload in a minute."
                : "Not live."}
          </span>{" "}
          {!confirming && (
            <span className="text-soft">
              ${PLAN.price} a year, {PLAN.services} services, your own domain.
            </span>
          )}
        </p>
        {!confirming && (
          <ActionForm action={openBilling}>
            <SubmitButton className="button">{live ? "Stay live" : "Go live"}</SubmitButton>
          </ActionForm>
        )}
      </div>
    </aside>
  );
}
