import { type Design, HISTORY_DAYS, type Status } from "@repo/db";
import { Mark, Rig } from "@repo/ui/components/vane";
import { type Row, TICKS } from "@/lib/preview";
import { headline, LABELS } from "@/lib/status";

/**
 * The top of a status page, drawn small: what its visitors would see with this design, in this
 * weather and with these words. It is a picture, so nothing in it can be pressed. It redraws what
 * `status_page` in apps/edge/src/page.rs writes and what status.css makes of it. Change both.
 */
export function Preview({
  design,
  statuses,
  name,
  description,
  link,
  picture,
  checked,
  rows,
}: {
  design: Design | null;
  /** The status of every service of the page, in their order. */
  statuses: Status[];
  name: string;
  description: string;
  link: string;
  picture: string | null;
  /** When the last round of checks was, as the page words it. */
  checked: string;
  /** The first services of the page, which are all that fits. */
  rows: Row[];
}) {
  const { status, text } = headline(statuses);
  const about = description.trim();
  // A link reads without its scheme, as on the page.
  const shown = link
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/$/, "");

  return (
    <div
      className="pv"
      data-design={design ?? undefined}
      role="img"
      aria-label={`The status page as it would look: ${text}`}
    >
      <div className="pv-page">
        <div className="sky pv-sky" data-status={status}>
          <div className="pv-wrap">
            <div className="pv-bar">
              <div className="pv-id">
                {picture && <img className="pv-logo" src={picture} alt="" />}
                <div>
                  <p className="pv-name">{name}</p>
                  {about && <p className="pv-about">{about}</p>}
                  {shown && <p className="pv-link pv-data">{shown}</p>}
                </div>
              </div>
              <p className="pv-data">Last checked {checked}</p>
            </div>
            <Rig className="pv-rig" />
            <p className="display pv-say">{text}</p>
          </div>
        </div>
        <div className="pv-wrap pv-main">
          <div className="pv-axis pv-data">
            <p>
              <span>{HISTORY_DAYS} days ago</span>
              <span>Today</span>
            </p>
            <span>Uptime</span>
          </div>
          {rows.map((row, index) => {
            const state = statuses[index] ?? "up";
            return (
              // A project may have two services of one name.
              // oxlint-disable-next-line react/no-array-index-key
              <div key={index} className="pv-row">
                <p className="pv-n">{row.name}</p>
                <div className="ticks">
                  {Array.from(row.days, (letter, day) => (
                    // oxlint-disable-next-line react/no-array-index-key
                    <i key={day} className={TICKS[letter]} />
                  ))}
                </div>
                <p className="pv-uptime pv-data">{row.uptime}</p>
                <p className="pv-state" data-status={state}>
                  <Mark />
                  {LABELS[state]}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
