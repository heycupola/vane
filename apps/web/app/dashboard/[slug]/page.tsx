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
import { currentStatus, LABELS } from "@/lib/status";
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

  return (
    <>
      <Link href="/dashboard" className="quiet text-[0.8125rem]">
        Projects
      </Link>
      <h1 className="mt-1 text-3xl font-[550] tracking-[-0.04em] wrap-anywhere">{project.name}</h1>
      <p className="mt-2 text-soft">
        <a
          href={`${scheme}://${address}`}
          target="_blank"
          rel="noreferrer"
          className="text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
        >
          {address}
        </a>
        . Changes show up there within a minute.
      </p>

      <section className="mt-12">
        <h2 className="mb-4 font-medium">Services</h2>
        {services.map((service) => (
          <ServiceRow
            key={service.id}
            project={project}
            service={service}
            days={days.get(service.id) ?? []}
          />
        ))}
        <div className="border-t border-line pt-6">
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
    <article className="border-t border-line py-5">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h3 className="min-w-0 truncate font-medium">{service.name}</h3>
        <div className="flex items-center gap-2">
          <StatusSelect
            {...ids}
            name={service.name}
            value={service.override}
            automatic={service.override ? "Automatic" : LABELS[service.status]}
          />
          <Vane status={currentStatus(service)} />
        </div>
      </div>
      <Ticks days={days} today={today()} />
      <details className="mt-2 text-[0.8125rem]">
        <summary className="flex justify-between gap-4 text-soft">
          <span className="min-w-0 truncate">{service.url ?? "Set by hand"}</span>
          <span className="flex gap-4 whitespace-nowrap">
            <span>{uptime(days) ?? "No history yet"}</span>
            <span className="quiet">Edit</span>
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
    <section className="mt-16">
      <h2 className="mb-4 font-medium">Custom domain</h2>
      {!project.domain && (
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
      )}
      {project.domain && project.domain_status === "active" && (
        <div className="flex items-center justify-between gap-4 border-y border-line py-4">
          <p className="flex min-w-0 items-center gap-3">
            <Vane status="up" label="Connected" />
            <span className="truncate">{project.domain}</span>
          </p>
          {remove}
        </div>
      )}
      {project.domain && project.domain_status === "pending" && (
        <>
          <p className="text-soft">
            Add this record where you manage DNS for {project.domain}, then check it here. If you
            use Cloudflare, set it to DNS only.
          </p>
          <dl className="my-5 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 border-y border-line py-4 wrap-anywhere">
            <dt className="text-soft">Type</dt>
            <dd>CNAME</dd>
            <dt className="text-soft">Name</dt>
            <dd>{project.domain}</dd>
            <dt className="text-soft">Target</dt>
            <dd>{domainTarget(project)}</dd>
          </dl>
          <div className="flex items-start gap-6">
            <ActionForm action={checkDomain} hidden={hidden}>
              <SubmitButton className="button">Check domain</SubmitButton>
            </ActionForm>
            <div className="pt-2">{remove}</div>
          </div>
        </>
      )}
    </section>
  );
}
