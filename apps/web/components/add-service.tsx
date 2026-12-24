"use client";

import { useState } from "react";
import { addService } from "@/app/dashboard/actions";
import { ActionForm, SubmitButton } from "./form";
import { ServiceFields } from "./service-fields";

/**
 * The last row of the services: the way to add one. It is a line until it is asked for, so a list
 * that is complete does not end in an empty form. A project without services starts with the form.
 */
export function AddService({ project, first }: { project: string; first: boolean }) {
  // "back" is the line again, after the form was closed: whoever closed it by keyboard is on it.
  const [shown, setShown] = useState<"line" | "form" | "back">(first ? "form" : "line");

  if (shown !== "form") {
    return (
      <button
        type="button"
        className="row add"
        autoFocus={shown === "back"}
        onClick={() => setShown("form")}
      >
        Add service
      </button>
    );
  }
  return (
    <ActionForm action={addService} hidden={{ project }} className="row">
      <ServiceFields autoFocus={!first} />
      <div className="col-span-2 col-start-4 flex items-center justify-end gap-6 max-[72rem]:col-span-1 max-[72rem]:col-start-auto">
        {!first && (
          <button type="button" className="quiet text-[0.9375rem]" onClick={() => setShown("back")}>
            Cancel
          </button>
        )}
        <SubmitButton className="button">Add service</SubmitButton>
      </div>
    </ActionForm>
  );
}
