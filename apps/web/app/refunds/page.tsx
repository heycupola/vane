import type { Metadata } from "next";
import Link from "next/link";
import { Policy, Support } from "@/components/policy";
import { REFUND_DAYS } from "@/lib/plan";

export const metadata: Metadata = {
  title: "Refund Policy",
  description: `Vane refunds a payment in full within ${REFUND_DAYS} days.`,
  alternates: { canonical: "/refunds" },
};

export default function Refunds() {
  return (
    <Policy title="Refund Policy" updated="December 29, 2026">
      <h2>Within {REFUND_DAYS} days</h2>
      <p>
        If you ask within {REFUND_DAYS} days of a payment, we refund it in full. You do not have to
        give a reason. This covers the plan, extra domains and yearly renewals.
      </p>

      <h2>How to ask</h2>
      <p>
        Write to <Support /> from the email address of your account. The refund goes back to the
        card you paid with, and what it paid for ends.
      </p>

      <h2>After {REFUND_DAYS} days</h2>
      <p>
        Payments are not refunded, except where the law requires it. You can still cancel under
        Billing in the dashboard, so that the plan does not renew.
      </p>
      <p>
        If you stop paying for an extra domain during the year, what is left of its price comes off
        your next bill. Removing the domain does not stop the payment. Stop paying in the settings
        of a project, or delete the project the domain is in.
      </p>

      <h2>Your rights</h2>
      <p>
        This policy does not limit the rights you have under the law where you live. See also the{" "}
        <Link href="/terms">Terms of Service</Link>.
      </p>
    </Policy>
  );
}
