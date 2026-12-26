import type { Project } from "@repo/db";
import { Mark } from "@repo/ui/components/vane";
import {
  buyDomain,
  checkDomain,
  connectDomain,
  dropDomain,
  removeDomain,
} from "@/app/dashboard/actions";
import { getPlan, paymentsOpen } from "@/lib/billing";
import { countDomains } from "@/lib/db";
import { domainTarget } from "@/lib/domains";
import { BILLING, EXTRA_DOMAIN, PLAN } from "@/lib/plan";
import { ActionForm, SubmitButton } from "./form";

/** The project's own address for its status page, and the record that points it at us. */
export async function Domain({
  project,
  waiting,
}: {
  project: Project;
  /** Whether a domain was just bought, and may still be on its way. */
  waiting: boolean;
}) {
  const [{ paid, domains }, used] = await Promise.all([
    getPlan(project.user_id),
    countDomains(project.user_id),
  ]);
  const left = BILLING ? PLAN.domains + domains - used : 1;
  /** Those on top of the plan that nothing uses. */
  const spare = Math.min(left, domains);
  const hidden = { project: project.id };
  const remove = (
    <ActionForm action={removeDomain} hidden={hidden}>
      <SubmitButton
        className="quiet h-10 text-[0.9375rem]"
        confirm={`Disconnect ${project.domain}?`}
      >
        Remove
      </SubmitButton>
    </ActionForm>
  );

  return (
    <section className="domain pt-14 first:pt-0">
      <h2 className="head label">Custom domain</h2>
      {!project.domain && !paid && (
        <p className="pt-4 text-[0.9375rem] text-soft">Part of the plan. Go live to connect one.</p>
      )}
      {!project.domain && paid && left <= 0 && (
        <div className="row">
          <p className="text-[0.9375rem] text-pretty text-soft">
            Your other projects use {used === 1 ? "the domain" : `the ${used} domains`} you have.
            One more is ${EXTRA_DOMAIN.price} a year.
          </p>
          {paymentsOpen() && !waiting && (
            <ActionForm action={buyDomain} hidden={hidden}>
              <SubmitButton
                className="button ghost"
                // Only the first one goes through checkout. After that this is all that asks.
                confirm={`Add a domain for $${EXTRA_DOMAIN.price} a year? It goes on the card you pay with.`}
              >
                Add a domain
              </SubmitButton>
            </ActionForm>
          )}
        </div>
      )}
      {!project.domain && paid && left > 0 && (
        <ActionForm action={connectDomain} hidden={hidden} className="row">
          <input
            name="domain"
            required
            inputMode="url"
            placeholder="status.acme.com"
            aria-label="Domain"
            autoComplete="off"
            className="field font-mono text-[0.75rem]"
          />
          <SubmitButton className="button ghost justify-self-end">Connect</SubmitButton>
        </ActionForm>
      )}
      {project.domain && project.domain_status === "active" && (
        <div className="row">
          <p className="data truncate">{project.domain}</p>
          <div className="flex items-center gap-8">
            <p className="sp-state" data-status="up">
              <Mark />
              Connected
            </p>
            {remove}
          </div>
        </div>
      )}
      {project.domain && project.domain_status === "pending" && (
        <>
          <div className="row">
            <dl className="record">
              <div>
                <dt className="label">Type</dt>
                <dd className="data">CNAME</dd>
              </div>
              <div>
                <dt className="label">Name</dt>
                <dd className="data">{project.domain}</dd>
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
          <p className="pt-4 text-[0.9375rem] text-pretty text-soft">
            Add this record to your DNS, then check it. On Cloudflare, set it to DNS only.
          </p>
        </>
      )}
      {paid && spare > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 pt-4 text-[0.9375rem] text-soft">
          <p>You pay for {spare === 1 ? "a domain" : `${spare} domains`} no project uses.</p>
          <ActionForm action={dropDomain} hidden={hidden}>
            <SubmitButton
              className="quiet underline underline-offset-4"
              confirm={`Stop paying $${EXTRA_DOMAIN.price} a year for one domain?`}
            >
              Stop paying for one
            </SubmitButton>
          </ActionForm>
        </div>
      )}
    </section>
  );
}
