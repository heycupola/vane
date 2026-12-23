"use client";

import {
  type ComponentProps,
  type ReactNode,
  startTransition,
  useActionState,
  useRef,
} from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/dashboard/actions";

export function SubmitButton({
  children,
  confirm,
  ...button
}: {
  children: ReactNode;
  /** Asked before the form is sent. */
  confirm?: string;
} & Pick<
  ComponentProps<"button">,
  "className" | "name" | "value" | "title" | "aria-label" | "aria-pressed"
>) {
  const { pending } = useFormStatus();
  return (
    <button
      {...button}
      type="submit"
      disabled={pending}
      aria-busy={pending}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

/**
 * A form for a server action that shows the action's error under its fields. React clears a form
 * after every action; this one keeps what was typed when the action refuses it.
 */
export function ActionForm({
  action,
  hidden,
  className,
  children,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  hidden?: Record<string, string>;
  className?: string;
  children: ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [state, submit, pending] = useActionState(async (previous: FormState, data: FormData) => {
    const next = await action(previous, data);
    if (!next?.error) form.current?.reset();
    return next;
  }, null);
  return (
    <form
      ref={form}
      aria-busy={pending}
      className="aria-busy:opacity-60"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const data = new FormData(event.currentTarget);
        startTransition(() => submit(data));
      }}
    >
      {hidden &&
        Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
      <div className={className}>{children}</div>
      {state?.error && (
        <p role="alert" className="mt-2 text-[0.8125rem] font-medium text-down">
          {state.error}
        </p>
      )}
    </form>
  );
}
