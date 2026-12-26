"use client";

import { Mark } from "@repo/ui/components/vane";
import { type CSSProperties, startTransition, useActionState, useState } from "react";
import { createProject } from "@/app/dashboard/actions";

/** How many letters a name has room for at full size. */
const ROOM = 16;

/**
 * The one question of a new project: its name. The longer it gets the smaller it is set, so all of
 * it stays in view.
 */
export function NewProject() {
  const [state, submit, pending] = useActionState(createProject, null);
  const [length, setLength] = useState(0);
  return (
    <form
      className="naming"
      aria-busy={pending}
      onSubmit={(event) => {
        // React empties a form after its action. What was typed stays when the action refuses it.
        event.preventDefault();
        if (pending) return;
        const data = new FormData(event.currentTarget);
        startTransition(() => submit(data));
      }}
    >
      <input
        name="name"
        required
        maxLength={60}
        placeholder="Project name"
        aria-label="Project name"
        autoComplete="off"
        autoFocus
        spellCheck={false}
        enterKeyHint="done"
        className="display"
        style={{ "--fit": Math.min(1, ROOM / length) } as CSSProperties}
        onChange={(event) => setLength(event.currentTarget.value.length)}
      />
      <button type="submit" className="plinth" disabled={pending} aria-busy={pending}>
        Create project
      </button>
      <p role="alert" className="font-medium">
        {state?.error && (
          <>
            <Mark status="down" />
            {state.error}
          </>
        )}
      </p>
    </form>
  );
}
