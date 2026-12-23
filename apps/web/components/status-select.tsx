"use client";

import type { Override } from "@repo/db";
import { type ReactNode, useState, useTransition } from "react";
import { setOverride } from "@/app/dashboard/actions";

export function StatusSelect({
  project,
  service,
  name,
  value,
  automatic,
  children,
}: {
  project: string;
  service: string;
  name: string;
  value: Override | null;
  /** What the status is when nobody has set it by hand. */
  automatic: string;
  /** The mark for the current status. It sits inside the menu. */
  children: ReactNode;
}) {
  const saved = value ?? "";
  const [draft, setDraft] = useState<string>(saved);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex items-center gap-2"
      // Not `action`: React would reset the menu to its first option after saving.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => setOverride(data));
      }}
    >
      <input type="hidden" name="project" value={project} />
      <input type="hidden" name="service" value={service} />
      {/* Public once saved, so arrowing through the options must not save them. */}
      {draft !== saved && (
        <button type="submit" disabled={pending} className="button h-8 px-3.5 text-[0.8125rem]">
          Save
        </button>
      )}
      <span className="relative flex items-center">
        <span className="pointer-events-none absolute left-2.5 flex">{children}</span>
        <select
          name="override"
          value={draft}
          aria-label={`Status of ${name}`}
          onChange={(event) => setDraft(event.currentTarget.value)}
          className="h-8 cursor-pointer appearance-none rounded-full border border-line bg-raised pr-7 pl-8 [field-sizing:content] transition-colors hover:border-soft"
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
          className="pointer-events-none absolute right-3 size-2.5 text-soft"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M2 3.5 5 6.5 8 3.5" />
        </svg>
      </span>
    </form>
  );
}
