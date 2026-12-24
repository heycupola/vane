"use client";

import { type ReactNode, useOptimistic } from "react";

export type Option = {
  value: string;
  /** What the choice is called, when its contents do not say so. */
  label?: string;
  children: ReactNode;
};

/**
 * One choice out of a few, each of them a button. The one pressed is in force on the screen at
 * once and the server hears of it after, so nobody waits for a press to land and nothing is
 * locked in the meantime. If the server does not take it, the screen goes back.
 */
export function Choice({
  action,
  name,
  value,
  hidden,
  options,
  label,
  className,
}: {
  action: (form: FormData) => Promise<void>;
  name: string;
  /** The option in force. */
  value: string;
  hidden: Record<string, string>;
  options: Option[];
  /** What is being chosen. */
  label: string;
  className?: string;
}) {
  const [chosen, choose] = useOptimistic(value);
  return (
    <form
      role="group"
      aria-label={label}
      className={className}
      action={async (form) => {
        const next = String(form.get(name));
        if (next === chosen) return;
        choose(next);
        await action(form);
      }}
    >
      {Object.entries(hidden).map(([key, id]) => (
        <input key={key} type="hidden" name={key} value={id} />
      ))}
      {options.map((option) => (
        <button
          key={option.value}
          type="submit"
          name={name}
          value={option.value}
          title={option.label}
          aria-label={option.label}
          aria-pressed={option.value === chosen}
        >
          {option.children}
        </button>
      ))}
    </form>
  );
}
