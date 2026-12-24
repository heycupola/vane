import type { Service } from "@repo/db";

/** What a service is: its name, and the address that says how it is. */
export function ServiceFields({
  service,
  autoFocus,
}: {
  service?: Pick<Service, "name" | "url">;
  /** For a form that was just asked for. */
  autoFocus?: boolean;
}) {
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
        autoFocus={autoFocus}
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
