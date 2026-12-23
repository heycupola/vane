import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Day, Project, Service } from "@repo/db";
import { Ticks, uptime } from "@repo/ui/components/ticks";
import { Vane } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/form";
import { StatusSelect } from "@/components/status-select";
import { requireUser } from "@/lib/auth";
import { getProject, today } from "@/lib/db";
import { domainTarget } from "@/lib/domains";
import { currentStatus, LABELS, overallStatus } from "@/lib/status";
import {
  addService,
  checkDomain,
  connectDomain,
  deleteProject,
  deleteService,
  removeDomain,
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
  const { project, services, days } = found;

  const root = getCloudflareContext().env.ROOT_DOMAIN;
  const address =
    project.domain_status === "active" && project.domain
      ? project.domain
      : `${project.slug}.${root}`;
  const scheme = root.startsWith("localhost") ? "http" : "https";
  const status = overallStatus(services);

  return (
    <>
      <Link href="/dashboard" className="quiet inline-flex items-center gap-1 text-[0.8125rem]">
        <svg
          viewBox="0 0 16 16"
          className="size-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M10 3.5 5.5 8 10 12.5" />
        </svg>
        Projects
      </Link>
      <h1 className="display mt-3 text-[2.75rem] wrap-anywhere">{project.name}</h1>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-soft">
        <a
          href={`${scheme}://${address}`}
          target="_blank"
          rel="noreferrer"
          className="flex h-8 max-w-full items-center gap-2 rounded-full border border-line bg-raised pr-3 pl-2.5 text-ink transition-colors hover:border-soft"
        >
          <Vane status={status} label={LABELS[status]} />
          <span className="truncate">{address}</span>
          <svg
            viewBox="0 0 16 16"
            className="size-3.5 flex-none text-soft"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M5.5 4.5h6v6M11.5 4.5l-7 7" />
          </svg>
        </a>
        Changes show up there within a minute.
      </p>

      <section className="mt-12">
        <h2 className="display text-[1.75rem]">Services</h2>
        <div className="card mt-4">
          {services.map((service) => (
            <ServiceRow
              key={service.id}
              project={project}
              service={service}
              days={days.get(service.id) ?? []}
            />
          ))}
          <div className="border-t border-line p-5 first:border-t-0">
            <ActionForm
              action={addService}
              hidden={{ project: project.id }}
              className="grid gap-2 sm:grid-cols-[2fr_3fr_auto]"
            >
              <ServiceFields />
              <SubmitButton className="button">Add service</SubmitButton>
            </ActionForm>
            <p className="mt-3 text-[0.8125rem] text-soft">
              Leave the URL empty for a service you only want to set by hand.
            </p>
          </div>
        </div>
      </section>

      <Domain project={project} />

      <section className="mt-16 border-t border-line pt-6">
        <ActionForm action={deleteProject} hidden={{ project: project.id }}>
          <SubmitButton
            className="text-down underline-offset-4 hover:underline"
            confirm={`Delete ${project.name} and its status page? Its history cannot be restored.`}
          >
            Delete project
          </SubmitButton>
        </ActionForm>
      </section>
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
        aria-label="URL to check"
        autoComplete="off"
        className="field"
      />
    </>
  );
}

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
  return (
    <article className="border-t border-line px-5 pt-4 pb-4 first:border-t-0">
      <div className="flex items-center justify-between gap-4">
        <h3 className="min-w-0 truncate font-medium">{service.name}</h3>
        <StatusSelect
          {...ids}
          name={service.name}
          value={service.override}
          automatic={service.override ? "Automatic" : LABELS[service.status]}
        >
          <Vane status={currentStatus(service)} />
        </StatusSelect>
      </div>
      <div className="mt-3 mb-2">
        <Ticks days={days} today={today()} />
      </div>
      <details className="group text-[0.8125rem]">
        <summary className="flex list-none justify-between gap-4 text-soft [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 truncate">{service.url ?? "Set by hand"}</span>
          <span className="flex gap-4 whitespace-nowrap">
            <span>{uptime(days) ?? "No history yet"}</span>
            <span className="quiet">
              <span className="group-open:hidden">Edit</span>
              <span className="hidden group-open:inline">Close</span>
            </span>
          </span>
        </summary>
        <div className="grid gap-3 pt-4 pb-1">
          <ActionForm
            action={updateService}
            hidden={ids}
            className="grid gap-2 text-[0.9375rem] sm:grid-cols-[2fr_3fr_auto]"
          >
            <ServiceFields service={service} />
            <SubmitButton className="button">Save</SubmitButton>
          </ActionForm>
          <ActionForm action={deleteService} hidden={ids}>
            <SubmitButton
              className="text-down underline-offset-4 hover:underline"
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
      <SubmitButton className="quiet" confirm={`Disconnect ${project.domain}?`}>
        Remove
      </SubmitButton>
    </ActionForm>
  );

  return (
    <section className="mt-14">
      <h2 className="display text-[1.75rem]">Custom domain</h2>
      {!project.domain && (
        <div className="mt-4">
          <ActionForm action={connectDomain} hidden={hidden} className="flex gap-2">
            <input
              name="domain"
              required
              inputMode="url"
              placeholder="status.acme.com"
              aria-label="Domain"
              autoComplete="off"
              className="field"
            />
            <SubmitButton className="button">Connect</SubmitButton>
          </ActionForm>
        </div>
      )}
      {project.domain && project.domain_status === "active" && (
        <div className="card mt-4 flex items-center justify-between gap-4 px-5 py-4">
          <p className="flex min-w-0 items-center gap-3">
            <Vane status="up" label="Connected" />
            <span className="truncate">{project.domain}</span>
          </p>
          {remove}
        </div>
      )}
      {project.domain && project.domain_status === "pending" && (
        <>
          <p className="mt-2 text-pretty text-soft">
            Add this record where you manage DNS for {project.domain}, then check it here. If you
            use Cloudflare, set it to DNS only.
          </p>
          <dl className="card mt-5 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2.5 px-5 py-4 wrap-anywhere">
            <dt className="text-soft">Type</dt>
            <dd className="font-mono text-[0.8125rem] leading-[1.75]">CNAME</dd>
            <dt className="text-soft">Name</dt>
            <dd className="font-mono text-[0.8125rem] leading-[1.75]">{project.domain}</dd>
            <dt className="text-soft">Target</dt>
            <dd className="font-mono text-[0.8125rem] leading-[1.75]">{domainTarget(project)}</dd>
          </dl>
          <div className="mt-5 flex items-start gap-6">
            <ActionForm action={checkDomain} hidden={hidden}>
              <SubmitButton className="button">Check domain</SubmitButton>
            </ActionForm>
            <div className="pt-2.5">{remove}</div>
          </div>
        </>
      )}
    </section>
  );
}
