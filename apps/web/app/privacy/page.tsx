import { HISTORY_DAYS } from "@repo/db";
import type { Metadata } from "next";
import Link from "next/link";
import { Policy, Support } from "@/components/policy";
import { OPERATOR } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What Vane stores, who processes it, how long it is kept, and how to delete it.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <Policy title="Privacy Policy" updated="December 28, 2026">
      <h2>Who is responsible</h2>
      <p>
        Vane is operated by {OPERATOR}. In this policy, “we” means Cupola Labs, LLC. It covers this
        website, the dashboard and the status pages we host. It does not cover copies of Vane that
        others run themselves.
      </p>

      <h2>What Vane stores</h2>
      <ul>
        <li>
          <strong className="font-medium">Your account.</strong> You sign in with GitHub. From
          GitHub, Vane receives and stores your name, email address, the address of your profile
          picture, your GitHub account ID, and the access token GitHub issues when you sign in.
        </li>
        <li>
          <strong className="font-medium">Your sessions.</strong> When each began and ends, and the
          IP address and browser it came from.
        </li>
        <li>
          <strong className="font-medium">Your projects.</strong> What you enter: names,
          descriptions, links, pictures, service URLs, domains, notices, and the webhook address for
          alerts.
        </li>
        <li>
          <strong className="font-medium">Check results.</strong> How many checks of a service
          passed or failed each day, and when incidents began and ended. A check looks at the status
          code of the answer, never at the page.
        </li>
        <li>
          <strong className="font-medium">Your plan.</strong> Whether it is paid, how many extra
          domains it has, and until when unpaid pages stay online. Your card goes to Stripe, and
          Vane never receives its number.
        </li>
        <li>
          <strong className="font-medium">Emails we send you.</strong> What each was about and when
          it was sent.
        </li>
      </ul>
      <p>
        What you put on a status page is public. Service URLs and the webhook address are not shown
        there.
      </p>

      <h2>Cookies and visitors</h2>
      <p>
        Vane sets cookies only to sign you in and keep you signed in. There is no analytics and no
        advertising. Status pages set no cookies of ours and run no JavaScript, and Vane stores
        nothing about who visits them.
      </p>

      <h2>How it is used</h2>
      <p>
        To sign you in, check your services, show your status pages, send the alerts you set up,
        take payment, answer you, keep Vane running and comply with the law. We do not sell personal
        information.
      </p>
      <p>
        We email the address GitHub gives us about your account, services, plan and domains. The
        emails come from notifications@cupo.la. You can turn off those about services for each
        project, in its settings under Alerts.
      </p>

      <h2>Who processes it</h2>
      <ul>
        <li>
          Cloudflare runs Vane and its database, sends the checks and serves the status pages. It
          may keep standard request logs, such as IP address, time and browser.
        </li>
        <li>GitHub signs you in.</li>
        <li>Resend sends our emails. It receives your email address and what each email says.</li>
        <li>
          Autumn and Stripe handle payment, once you open checkout. Autumn receives your Vane
          account ID, name and email address.
        </li>
        <li>
          The service behind your webhook, such as Slack or Discord, receives the alerts you set up.
        </li>
      </ul>
      <p>They may process information in the United States and other countries.</p>

      <h2>How long it is kept</h2>
      <ul>
        <li>Daily check results and ended incidents: {HISTORY_DAYS} days.</li>
        <li>Notices with an end: until they end, or until you remove them.</li>
        <li>Records of emails: 30 days after they were written.</li>
        <li>
          Everything else: until you delete it in the dashboard, or ask us to delete your account.
        </li>
        <li>
          Cloudflare keeps restore points of the database for up to 30 days, so deleted information
          can remain in them that long.
        </li>
        <li>Autumn and Stripe keep their own records of payments.</li>
      </ul>

      <h2>Deleting and your rights</h2>
      <p>
        You can delete services and projects in the dashboard. To delete your account, write to{" "}
        <Support /> from its email address. This also cancels your plan.
      </p>
      <p>
        Depending on where you live, you may have rights to access, correct, export, restrict or
        delete your information, or to object to how it is used. Write to the same address. You may
        also complain to your local data protection authority.
      </p>

      <h2>Children</h2>
      <p>Vane is not intended for anyone under 18.</p>

      <h2>Changes and contact</h2>
      <p>
        If this policy changes, we will update this page and the date above. Questions: <Support />.
        See also the <Link href="/terms">Terms of Service</Link>.
      </p>
    </Policy>
  );
}
