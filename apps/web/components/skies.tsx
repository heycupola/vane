import type { Status } from "@repo/db";
import { Rig } from "@repo/ui/components/vane";
import { Fragment } from "react";
import { LABELS } from "@/lib/status";

/** The four skies of a status page, and what puts each one up. */
const SKIES: { sky: string; status: Status; rule: string }[] = [
  { sky: "Clear", status: "up", rule: "Every service answers." },
  { sky: "Haze", status: "degraded", rule: "Something is off. Set by hand." },
  { sky: "Storm", status: "down", rule: "No answer, asked twice." },
  { sky: "Overcast", status: "unknown", rule: "Nothing to report." },
];

/**
 * The skies side by side, each with its vane. They are one choice, so the one chosen or
 * pointed at opens. The values are the names of the skies, not of the statuses: a checked
 * "degraded" or "down" would turn the whole page.
 */
export function Skies() {
  return (
    <fieldset>
      <legend className="sr-only">The four skies of a status page</legend>
      <div className="skies">
        {SKIES.map(({ sky, status, rule }, index) => (
          <Fragment key={sky}>
            <input
              type="radio"
              name="sky"
              id={`sky-${status}`}
              value={sky.toLowerCase()}
              defaultChecked={index === 0}
              className="sr-only"
            />
            <label htmlFor={`sky-${status}`} className="sky" data-status={status}>
              <span className="label">{sky}</span>
              <Rig />
              <span className="say">
                <span className="display">{LABELS[status]}</span>
                <span>{rule}</span>
              </span>
            </label>
          </Fragment>
        ))}
      </div>
    </fieldset>
  );
}
