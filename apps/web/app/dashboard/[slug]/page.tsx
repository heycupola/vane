import { type Day, HISTORY_DAYS, type Override, type Project, type Service } from "@repo/db";
import { Ticks, uptime } from "@repo/ui/components/ticks";
import { Mark } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddService } from "@/components/add-service";
import { Choice } from "@/components/choice";
import { ActionForm, SubmitButton } from "@/components/form";
import { Notices } from "@/components/notices";
import { PlanNotice } from "@/components/plan-notice";
import { ServiceFields } from "@/components/service-fields";
import { requireUser } from "@/lib/auth";
import { getProject, now, today } from "@/lib/db";
import { currentStatus, LABELS } from "@/lib/status";
import { deleteService, setOverride, updateService } from "../actions";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).slug };
}

/** The first page of a project: what it watches, and what it tells its visitors in words. */
export default async function ServicesPage({ params }: Props) {
  const user = await requireUser();
  const found = await getProject(user.id, (await params).slug);
  if (!found) notFound();
  const { project, services, days, notices } = found;

  return (
    <>
      <PlanNotice />
      <main className="sp-wrap pt-10 pb-24">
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
          <AddService project={project.id} first={services.length === 0} />
          {services.length === 0 && (
            <p className="pt-4 text-[0.9375rem] text-pretty text-soft">
              Vane checks the URL every minute. Leave it empty to set the status by hand.
            </p>
          )}
        </section>

        <Notices project={project} notices={notices} now={now()} />
      </main>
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
        <Choice
          action={setOverride}
          name="override"
          value={service.override ?? ""}
          hidden={ids}
          label={`Status of ${service.name}`}
          className="by-hand"
          options={BY_HAND.map(({ value, label }) => ({
            value,
            label,
            children: value ? <Mark status={value} /> : "Auto",
          }))}
        />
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
