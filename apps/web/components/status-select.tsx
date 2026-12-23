"use client";

import type { Override } from "@repo/db";
import { useState, useTransition } from "react";
import { setOverride } from "@/app/dashboard/actions";

export function StatusSelect({
  project,
  service,
  name,
  value,
  automatic,
}: {
  project: string;
  service: string;
  name: string;
  value: Override | null;
  /** What the status is when nobody has set it by hand. */
  automatic: string;
}) {
  const saved = value ?? "";
  const [draft, setDraft] = useState<string>(saved);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex items-center gap-1.5"
      // Not `action`: React would reset the menu to its first option after saving.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => setOverride(data));
      }}
    >
      <input type="hidden" name="project" value={project} />
      <input type="hidden" name="service" value={service} />
      <select
        name="override"
        value={draft}
        aria-label={`Status of ${name}`}
        onChange={(event) => setDraft(event.currentTarget.value)}
        className="cursor-pointer appearance-none [field-sizing:content] bg-transparent text-right"
      >
        <option value="">{automatic}</option>
        <optgroup label="Set by hand">
          <option value="up">Operational (set)</option>
          <option value="degraded">Degraded (set)</option>
          <option value="down">Down (set)</option>
        </optgroup>
      </select>
      <svg
        viewBox="0 0 10 10"
        className="pointer-events-none size-2.5 text-soft"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <path d="M2 3.500 5 6.500 8 3.500" />
      </svg>
      {/* Public once saved, so arrowing through the options must not save them. */}
      {draft !== saved && (
        <button
          type="submit"
          disabled={pending}
          className="font-medium text-up underline-offset-4 hover:underline disabled:opacity-60"
        >
          Save
        </button>
      )}
    </form>
  );
}
