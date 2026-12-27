import type { Project } from "@repo/db";
import { Mark } from "@repo/ui/components/vane";
import {
  checkDomain,
  connectDomain,
  dropDomain,
  payDomain,
  removeDomain,
} from "@/app/dashboard/actions";
import { getPlan, paymentsOpen } from "@/lib/billing";
import { countDomains, type ProjectDomain } from "@/lib/db";
import { domainsEnabled, domainTarget } from "@/lib/domains";
import { BILLING, EXTRA_DOMAIN, PLAN } from "@/lib/plan";
import { ActionForm, SendNow, SubmitButton } from "./form";

/** The project's own addresses for its status page, and the record that points each at us. */
export async function Domains({
  project,
  domains,
  bought,
  wanted,
}: {
  project: Project;
  domains: ProjectDomain[];
  /** How many extra domains the account has after the payment someone is back from. */
  bought: number;
  /** The domain that payment was for. */
  wanted?: string;
}) {
  const [plan, used] = await Promise.all([getPlan(project.user_id), countDomains(project.user_id)]);
  const left = BILLING ? PLAN.domains + plan.domains - used : 1;
  /** Those on top of the plan that nothing uses. */
  const spare = Math.min(left, plan.domains);
  const arriving = bought > plan.domains;
  const pending = domains.filter((one) => one.covered && one.status === "pending").length;
  const hidden = { project: project.id };

  return (
    <section className="domain pt-14 first:pt-0">
      <h2 className="head label">Custom domains</h2>
      {domains.map((domain) => (
        <Row
          key={domain.domain}
          project={project}
          domain={domain}
          // Removing it leaves one more unused, and then the payment for one stops.
          extra={plan.paid && plan.domains > 0 && left >= 0}
        />
      ))}
      {pending > 0 && (
        <p className="pt-4 pb-6 text-[0.9375rem] text-pretty text-soft">
          Add {pending === 1 ? "this record" : "these records"} to your DNS, then check{" "}
          {pending === 1 ? "it" : "them"}. On Cloudflare, set {pending === 1 ? "it" : "them"} to DNS
          only.
        </p>
      )}
      {!plan.paid ? (
        domains.length === 0 && (
          <p className="pt-4 text-[0.9375rem] text-soft">
            Part of the plan. Go live to connect one.
          </p>
        )
      ) : !domainsEnabled() ? (
        <p className="pt-4 text-[0.9375rem] text-soft">
          Custom domains are not set up on this server yet.
        </p>
      ) : (
        // One that is not paid for comes first, and so does a payment on its way.
        left >= 0 &&
        !arriving && (
          <ActionForm
            // A new one once a domain is in the list, so what was typed is gone.
            key={domains.length}
            action={connectDomain}
            hidden={left > 0 ? hidden : { ...hidden, extra: "yes" }}
            className="row"
          >
            <input
              name="domain"
              required
              inputMode="url"
              placeholder="status.acme.com"
              aria-label="Domain"
              autoComplete="off"
              defaultValue={wanted}
              className="field font-mono text-[0.75rem]"
            />
            <SubmitButton
              className="button ghost justify-self-end"
              confirm={
                left > 0
                  ? undefined
                  : `An extra domain is $${EXTRA_DOMAIN.price} a year, until you remove it.`
              }
            >
              Connect
            </SubmitButton>
            {bought > 0 && wanted && left > 0 && <SendNow />}
          </ActionForm>
        )
      )}
      {plan.paid && spare > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 pt-4 text-[0.9375rem] text-soft">
          <p>
            {spare === 1 ? "One extra domain is" : `${spare} extra domains are`} paid for and not
            connected.
          </p>
          <ActionForm action={dropDomain} hidden={hidden}>
            <SubmitButton
              className="quiet underline underline-offset-4"
              confirm={`Stop paying $${EXTRA_DOMAIN.price} a year for one extra domain? What is left of the year comes off your next bill.`}
            >
              Stop paying
            </SubmitButton>
          </ActionForm>
        </div>
      )}
    </section>
  );
}

function Row({
  project,
  domain: { domain, status, covered },
  extra,
}: {
  project: Project;
  domain: ProjectDomain;
  extra: boolean;
}) {
  const hidden = { project: project.id, domain };
  const remove = (
    <ActionForm action={removeDomain} hidden={hidden}>
      <SubmitButton
        className="quiet h-10 text-[0.9375rem]"
        confirm={`Remove ${domain}? It stops showing your status page.${
          extra
            ? ` You stop paying $${EXTRA_DOMAIN.price} a year for it, and what is left of the year comes off your next bill.`
            : ""
        }`}
      >
        Remove
      </SubmitButton>
    </ActionForm>
  );

  if (!covered) {
    return (
      <article>
        <div className="row">
          <p className="data truncate">{domain}</p>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <p className="sp-state" data-status="down">
              <Mark />
              Offline, not paid for
            </p>
            {remove}
            {paymentsOpen() && (
              <ActionForm action={payDomain} hidden={hidden}>
                <SubmitButton
                  className="button ghost"
                  confirm={`An extra domain is $${EXTRA_DOMAIN.price} a year, until you remove it.`}
                >
                  Pay
                </SubmitButton>
              </ActionForm>
            )}
          </div>
        </div>
      </article>
    );
  }
  if (status === "active") {
    return (
      <article>
        <div className="row">
          <p className="data truncate">{domain}</p>
          <div className="flex items-center gap-8">
            <p className="sp-state" data-status="up">
              <Mark />
              Connected
            </p>
            {remove}
          </div>
        </div>
      </article>
    );
  }
  return (
    <article>
      <div className="row">
        <dl className="record">
          <div>
            <dt className="label">Type</dt>
            <dd className="data">CNAME</dd>
          </div>
          <div>
            <dt className="label">Name</dt>
            <dd className="data">{domain}</dd>
          </div>
          <div>
            <dt className="label">Target</dt>
            <dd className="data">{domainTarget(project)}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
          <p className="sp-state h-10" data-status="unknown">
            <Mark />
            Not connected yet
          </p>
          {remove}
          <ActionForm action={checkDomain} hidden={hidden}>
            <SubmitButton className="button ghost">Check domain</SubmitButton>
          </ActionForm>
        </div>
      </div>
    </article>
  );
}
