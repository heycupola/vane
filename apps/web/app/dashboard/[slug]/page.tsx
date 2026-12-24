import {
  type Day,
  DESIGNS,
  designName,
  HISTORY_DAYS,
  type Override,
  type Project,
  type Service,
} from "@repo/db";
import { Ticks, uptime } from "@repo/ui/components/ticks";
import { Mark, Rig } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alerts } from "@/components/alerts";
import { Badge } from "@/components/badge";
import { Band } from "@/components/band";
import { ActionForm, SubmitButton } from "@/components/form";
import { Notices } from "@/components/notices";
import { Picture } from "@/components/picture";
import { requireUser } from "@/lib/auth";
import { getProject, now, today } from "@/lib/db";
import { domainTarget, pageAddress } from "@/lib/domains";
import { currentStatus, LABELS, overallStatus } from "@/lib/status";
import {
  addService,
  checkDomain,
  connectDomain,
  deleteProject,
  deleteService,
  removeDomain,
  removePicture,
  setDesign,
  setOverride,
  updateProfile,
  updateService,
} from "../actions";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).slug };
}

export default async function ProjectPage({ params }: Props) {
  const user = await requireUser();
  const found = await getProject(user.id, (await params).slug);
  if (!found) notFound();
  const { project, services, days, notices } = found;

  const address = pageAddress(project);
  const scheme = address.startsWith("localhost") ? "http" : "https";
  const status = overallStatus(services);
  // A design that is no longer offered is the first one, as it is on the status page.
  const design = DESIGNS.find((key) => key === project.design) ?? null;
  // The picture comes from where the status page does, so this is the one its visitors see.
  const picture = project.logo_at
    ? `${new URL(`${scheme}://${address}`).origin}/_vane/logo/${project.id}?v=${project.logo_at}`
    : null;

  return (
    <>
      <Band status={status} design={design} inside>
        <h1 className="display min-w-0 text-[2.75rem] wrap-anywhere">{project.name}</h1>
        <a
          href={`${scheme}://${address}`}
          target="_blank"
          rel="noreferrer"
          className="data link flex min-w-0 items-center gap-2.5 pb-1.5 font-normal"
        >
          <Mark status={status} label={LABELS[status]} className="text-[1.125rem]" />
          <span className="truncate">{address}</span>
        </a>
      </Band>

      <main className="sp-wrap pt-10 pb-16">
        <section className="services" aria-label="Services">
          <div className="head label" aria-hidden="true">
            <span>Services</span>
            {services.length > 0 && (
              <>
                <span className="flex justify-between max-[72rem]:hidden">
                  <span>{HISTORY_DAYS} days ago</span>
                  <span>Today</span>
                </span>
                <span className="text-right max-[72rem]:hidden">Uptime</span>
                <span className="max-[72rem]:hidden">Status</span>
                <span className="max-[72rem]:hidden">Override</span>
              </>
            )}
          </div>
          {services.map((service) => (
            <ServiceRow
              key={service.id}
              project={project}
              service={service}
              days={days.get(service.id) ?? []}
            />
          ))}
          <ActionForm action={addService} hidden={{ project: project.id }} className="row">
            <ServiceFields />
            <SubmitButton className="button col-span-2 col-start-4 justify-self-end max-[72rem]:col-span-1 max-[72rem]:col-start-auto">
              Add service
            </SubmitButton>
          </ActionForm>
        </section>

        <Notices project={project} notices={notices} now={now()} />

        <Domain project={project} />

        <Alerts project={project} />

        <Badge project={project} />

        <section className="profile pt-14">
          <h2 className="head label">Profile</h2>
          <ActionForm action={updateProfile} hidden={{ project: project.id }} className="row">
            <Picture src={picture} />
            <input
              name="description"
              maxLength={160}
              defaultValue={project.description ?? undefined}
              placeholder="Description"
              aria-label="Description"
              autoComplete="off"
              className="field"
            />
            <input
              name="link"
              inputMode="url"
              maxLength={2048}
              defaultValue={project.link ?? undefined}
              placeholder="https://acme.com"
              aria-label="Link to the project"
              autoComplete="off"
              className="field font-mono text-[0.75rem]"
            />
            <SubmitButton className="button justify-self-end">Save</SubmitButton>
          </ActionForm>
          {picture && (
            <ActionForm action={removePicture} hidden={{ project: project.id }}>
              <SubmitButton className="quiet pt-3 text-[0.9375rem]">Remove picture</SubmitButton>
            </ActionForm>
          )}
        </section>

        <section className="designs pt-14">
          <h2 className="head label">Design</h2>
          {/* One press and it is public, like a status set by hand. */}
          <form action={setDesign} role="group" aria-label="Design of the status page">
            <input type="hidden" name="project" value={project.id} />
            {[null, ...DESIGNS].map((key) => (
              <SubmitButton
                key={key ?? ""}
                name="design"
                value={key ?? ""}
                aria-pressed={design === key}
              >
                <span className="sky" data-status="up" data-design={key ?? undefined}>
                  <Rig />
                </span>
                <span className="label">{designName(key)}</span>
              </SubmitButton>
            ))}
          </form>
        </section>

        <section className="pt-16">
          <ActionForm action={deleteProject} hidden={{ project: project.id }}>
            <SubmitButton
              className="quiet text-[0.9375rem] hover:text-down"
              confirm={`Delete ${project.name} and its status page? Its history cannot be restored.`}
            >
              Delete project
            </SubmitButton>
          </ActionForm>
        </section>
      </main>
    </>
  );
}

function ServiceFields({ service }: { service?: Service }) {
  return (
    <>
      <input
        name="name"
        required
        maxLength={60}
        defaultValue={service?.name}
        placeholder="Name"
        aria-label="Service name"
        autoComplete="off"
        className="field"
      />
      <input
        name="url"
        inputMode="url"
        maxLength={2048}
        defaultValue={service?.url ?? undefined}
        placeholder="https://acme.com/health"
        aria-label="URL to check. Leave it empty for a service you only set by hand."
        autoComplete="off"
        className="field font-mono text-[0.75rem]"
      />
    </>
  );
}

const BY_HAND: { value: Override | ""; label: string }[] = [
  { value: "", label: "Follow the checks" },
  { value: "up", label: "Set to operational" },
  { value: "degraded", label: "Set to degraded" },
  { value: "down", label: "Set to down" },
];

function ServiceRow({
  project,
  service,
  days,
}: {
  project: Project;
  service: Service;
  days: Day[];
}) {
  const ids = { project: project.id, service: service.id };
  const status = currentStatus(service);
  const share = uptime(days);
  return (
    <article>
      <div className="row">
        <h2 className="sp-n">{service.name}</h2>
        <Ticks days={days} today={today()} />
        <p className="sp-uptime data">
          {share}
          {share && <span className="sp-unit"> uptime</span>}
        </p>
        <p className="sp-state" data-status={status}>
          <Mark />
          {LABELS[status]}
        </p>
        {/* One press and it is public, so each choice is a button, never a menu to arrow through. */}
        <form
          action={setOverride}
          role="group"
          aria-label={`Status of ${service.name}`}
          className="by-hand"
        >
          <input type="hidden" name="project" value={ids.project} />
          <input type="hidden" name="service" value={ids.service} />
          {BY_HAND.map(({ value, label }) => (
            <SubmitButton
              key={value}
              name="override"
              value={value}
              title={label}
              aria-label={label}
              aria-pressed={(service.override ?? "") === value}
            >
              {value ? <Mark status={value} /> : "Auto"}
            </SubmitButton>
          ))}
        </form>
      </div>
      <details className="group">
        <summary className="data flex list-none gap-4 text-soft [&::-webkit-details-marker]:hidden">
          <span className="truncate">{service.url ?? "No URL"}</span>
          <span className="quiet underline decoration-none underline-offset-4">
            <span className="group-open:hidden">Edit</span>
            <span className="hidden group-open:inline">Close</span>
          </span>
        </summary>
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2 pt-0.5 pb-3.5 max-sm:grid">
          <ActionForm
            action={updateService}
            hidden={ids}
            className="grid gap-2 sm:grid-cols-[13.5rem_minmax(12rem,24rem)_auto]"
          >
            <ServiceFields service={service} />
            <SubmitButton className="button">Save</SubmitButton>
          </ActionForm>
          <ActionForm action={deleteService} hidden={ids}>
            <SubmitButton
              className="quiet h-10 text-[0.9375rem] hover:text-down"
              confirm={`Delete ${service.name} and its history?`}
            >
              Delete service
            </SubmitButton>
          </ActionForm>
        </div>
      </details>
    </article>
  );
}

function Domain({ project }: { project: Project }) {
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
    <section className="domain pt-14">
      <h2 className="head label">Custom domain</h2>
      {!project.domain && (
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
