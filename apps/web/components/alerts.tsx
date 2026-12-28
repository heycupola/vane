import type { Project } from "@repo/db";
import { removeAlerts, setAlertEmail, setAlerts } from "@/app/dashboard/actions";
import { ActionForm, SubmitButton } from "./form";

/** Where to tell the owner that a service changed status. */
export function Alerts({ project, email }: { project: Project; email: string }) {
  const hidden = { project: project.id };
  return (
    <section className="domain pt-14">
      <h2 className="head label">Alerts</h2>
      <div className="row">
        <p className="data truncate">{email}</p>
        <form action={setAlertEmail}>
          <input type="hidden" name="project" value={project.id} />
          <input type="hidden" name="email" value={project.alert_email ? "off" : "on"} />
          <SubmitButton className="quiet h-10 text-[0.9375rem]">
            {project.alert_email ? "Turn off emails" : "Turn on emails"}
          </SubmitButton>
        </form>
      </div>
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
            Emails and messages go out when a service changes status. The webhook can be from Slack,
            Discord or anything else.
          </p>
        </>
      )}
    </section>
  );
}
