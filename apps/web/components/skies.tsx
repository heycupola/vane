import type { Status } from "@repo/db";
import { Rig } from "@repo/ui/components/vane";
import { Fragment } from "react";
import { LABELS } from "@/lib/status";

/** The four skies of a status page, and what puts each one up. */
const SKIES: { sky: string; status: Status; rule: string }[] = [
  { sky: "clear", status: "up", rule: "Every service is up" },
  { sky: "haze", status: "degraded", rule: "Set by you" },
  { sky: "storm", status: "down", rule: "Two failed checks" },
  { sky: "overcast", status: "unknown", rule: "No checks yet" },
];

/**
 * The skies side by side, each with its vane. They are one choice, and the one chosen
 * opens. Pointing at one moves nothing. The values are the names of the skies, not of the statuses: a checked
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
              value={sky}
              defaultChecked={index === 0}
              className="sr-only"
            />
            <label htmlFor={`sky-${status}`} className="sky" data-status={status}>
              <span className="label">{LABELS[status]}</span>
              <Rig />
              <span className="say">{rule}</span>
            </label>
          </Fragment>
        ))}
      </div>
    </fieldset>
  );
}
