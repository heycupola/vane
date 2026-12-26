import type { Project } from "@repo/db";
import { Mark } from "@repo/ui/components/vane";
import { checkDomain, connectDomain, removeDomain } from "@/app/dashboard/actions";
import { getPlan } from "@/lib/billing";
import { domainTarget } from "@/lib/domains";
import { ActionForm, SubmitButton } from "./form";

/** The project's own address for its status page, and the record that points it at us. */
export async function Domain({ project }: { project: Project }) {
  const { paid } = await getPlan(project.user_id);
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
      {!project.domain && paid && (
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
    </section>
  );
}
