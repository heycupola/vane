"use client";

import {
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/dashboard/actions";

export function SubmitButton({
  children,
  confirm,
  className,
}: {
  children: ReactNode;
  /** Asked before the form is sent. The answer that sends it is named like the button. */
  confirm?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  const dialog = useRef<HTMLDialogElement>(null);
  const question = useId();
  return (
    <>
      <button
        className={className}
        type="submit"
        disabled={pending}
        aria-busy={pending}
        onClick={(event) => {
          if (!confirm) return;
          event.preventDefault();
          if (event.currentTarget.form?.reportValidity()) dialog.current?.showModal();
        }}
      >
        {children}
      </button>
      {confirm && (
        <dialog
          ref={dialog}
          className="ask"
          aria-labelledby={question}
          // Only the backdrop is the dialog itself. What is in it has its own box.
          onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        >
          <div>
            <p id={question}>{confirm}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="button ghost"
                onClick={() => dialog.current?.close()}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button"
                onClick={(event) => {
                  dialog.current?.close();
                  event.currentTarget.form?.requestSubmit();
                }}
              >
                {children}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}

/** Sends the form it is in as soon as it is there: someone back from paying has asked already. */
export function SendNow() {
  const here = useRef<HTMLInputElement>(null);
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current) here.current?.form?.requestSubmit();
    sent.current = true;
  }, []);
  return <input ref={here} type="hidden" name="bought" value="yes" />;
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
  const [{ error, sent }, submit, pending] = useActionState(
    async (previous: { error?: string; sent: number }, data: FormData) => {
      const error = (await action(null, data))?.error;
      return { error, sent: error ? previous.sent : previous.sent + 1 };
    },
    { error: undefined, sent: 0 },
  );
  // Only once the page that came back is in place. Before that, clearing the form would put the
  // words from before the save back in its fields for a moment.
  useLayoutEffect(() => {
    if (sent > 0) form.current?.reset();
  }, [sent]);
  return (
    <form
      ref={form}
      aria-busy={pending}
      // A save that is over at once does not flicker; one that takes a while fades.
      className="transition-opacity aria-busy:opacity-60 aria-busy:delay-300"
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
      {error && (
        <p role="alert" className="mt-2 text-[0.8125rem] font-medium text-down">
          {error}
        </p>
      )}
    </form>
  );
}
