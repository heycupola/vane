import type { Project } from "@repo/db";
import { removeAlerts, setAlerts } from "@/app/dashboard/actions";
import { ActionForm, SubmitButton } from "./form";

/** Where to tell the owner that a service changed status. */
export function Alerts({ project }: { project: Project }) {
  const hidden = { project: project.id };
  return (
    <section className="domain pt-14">
      <h2 className="head label">Alerts</h2>
      {project.alert_url ? (
        <div className="row">
          {/* The rest of the address is a key to that channel. */}
          <p className="data truncate">{new URL(project.alert_url).hostname}</p>
          <ActionForm action={removeAlerts} hidden={hidden}>
            <SubmitButton className="quiet h-10 text-[0.9375rem]">Remove</SubmitButton>
          </ActionForm>
        </div>
      ) : (
        <>
          <ActionForm action={setAlerts} hidden={hidden} className="row">
            <input
              name="url"
              required
              inputMode="url"
              maxLength={2048}
              placeholder="https://hooks.slack.com/services/…"
              aria-label="Webhook for alerts"
              autoComplete="off"
              className="field font-mono text-[0.75rem]"
            />
            <SubmitButton className="button ghost justify-self-end">
              Send a test and save
            </SubmitButton>
          </ActionForm>
          <p className="pt-4 text-[0.9375rem] text-pretty text-soft">
            A Slack, Discord or other webhook. It gets a message when a service changes status.
          </p>
        </>
      )}
    </section>
  );
}
