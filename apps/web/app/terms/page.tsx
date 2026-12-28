import type { Metadata } from "next";
import Link from "next/link";
import { Policy, Support } from "@/components/policy";
import { EXTRA_DOMAIN, GRACE_DAYS, INCLUDES, PLAN } from "@/lib/plan";
import { OPERATOR, REPO_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using Vane's hosted status pages.",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <Policy title="Terms of Service" updated="December 28, 2026">
      <h2>The agreement</h2>
      <p>
        These terms are an agreement between you and {OPERATOR}, which operates Vane. They cover
        this website, the dashboard and the status pages we host. By signing in or using Vane, you
        agree to them and to the <Link href="/privacy">Privacy Policy</Link>.
      </p>
      <p>
        The source code is separate. You may use it under its{" "}
        <a href={`${REPO_URL}/blob/main/LICENSE`}>MIT license</a>.
      </p>

      <h2>Your account</h2>
      <p>
        You must be at least 18 and legally able to accept these terms. You are responsible for what
        is done through your account. Tell us promptly if someone else has used it.
      </p>

      <h2>Plan and payment</h2>
      <ul>
        <li>Setting up is free. Your status pages go online once you have paid.</li>
        <li>
          The plan costs ${PLAN.price} a year and puts all your projects online, with {INCLUDES}.
          Each extra custom domain costs ${EXTRA_DOMAIN.price} a year. Taxes may be added at
          checkout.
        </li>
        <li>The plan and extra domains renew each year until you cancel.</li>
        <li>
          You can cancel at any time under Billing in the dashboard. Your pages stay online until
          the end of the year you paid for.
        </li>
        <li>
          When a plan ends or a payment fails, your pages stay online for {GRACE_DAYS} more days.
          Then they go offline and their checks stop. Your projects are not deleted.
        </li>
        <li>
          Refunds are described in the <Link href="/refunds">Refund Policy</Link>.
        </li>
        <li>If the price changes, the new price applies from your next renewal.</li>
      </ul>

      <h2>Acceptable use</h2>
      <p>You may not:</p>
      <ul>
        <li>add services or domains that you do not own or have no permission to use;</li>
        <li>use checks or alerts to put load on, probe or disturb someone else’s service;</li>
        <li>pretend to be someone else, or publish anything unlawful or misleading;</li>
        <li>get around Vane’s limits, or interfere with Vane or what it runs on.</li>
      </ul>

      <h2>Your content</h2>
      <p>
        What you add stays yours. You allow us to store it and show it on your status pages, only to
        run Vane for you.
      </p>

      <h2>Availability</h2>
      <p>
        Vane can miss a check, be late or be wrong, and the services it runs on can fail. We give no
        availability guarantee. Do not rely on Vane alone where a missed check would cause harm.
        Features may change or end.
      </p>

      <h2>Ending</h2>
      <p>
        You may stop using Vane at any time. To delete your account, write to <Support />. We may
        suspend or end access to stop misuse, protect others, comply with the law or enforce these
        terms.
      </p>

      <h2>No warranty</h2>
      <p>
        Vane is provided “as is”, without warranty of any kind, express or implied, including
        warranties of merchantability, fitness for a particular purpose and noninfringement.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, Cupola Labs, LLC is not liable for claims, damages
        or other liability arising from your use of Vane.
      </p>

      <h2>Changes, law and contact</h2>
      <p>
        When these terms change, we will update this page and the date above. Delaware law governs
        them, excluding its conflict-of-law principles. Nothing here limits rights that the law
        where you live does not let you give up. Questions: <Support />.
      </p>
    </Policy>
  );
}
