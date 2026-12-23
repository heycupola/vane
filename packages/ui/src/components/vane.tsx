import type { Status } from "@repo/db";

const PATH =
  "M16 1l6 11.5-4.6-1.55v9.55l4.1 3.25V31L16 26.75 10.5 31v-7.25l4.1-3.25v-9.55L10 12.5z";
/** The mark on the rim that the vane points at. It turns with the vane. */
const POINTER = "M15.45-4.6h1.1v3.2h-1.1z";
const STOPS = "M16-4.4v2.8M28.45 3.55l1.98-1.98M33.6 16h2.8";

type Props = {
  status?: Status;
  label?: string;
  className?: string;
};

const a11y = (label?: string) =>
  label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const);

/** The mark. With a status it turns to point at it. */
export function Vane({ status, label, className = "size-4" }: Props) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      className={status ? `vane ${className}` : className}
      data-status={status}
      {...a11y(label)}
    >
      <path d={PATH} />
    </svg>
  );
}

/** The vane on its dial, for the place where a page states the status. */
export function Dial({ status, label, className = "size-20" }: Props) {
  return (
    <svg
      viewBox="-6 -6 44 44"
      className={`dial ${className}`}
      data-status={status}
      {...a11y(label)}
    >
      <circle className="face" cx="16" cy="16" r="21.5" />
      <circle className="rose" cx="16" cy="16" r="19" pathLength="72" />
      <path className="stops" d={STOPS} />
      <path className="needle" d={POINTER + PATH} />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {/* Cropped to the arrow, so the logo lines up with the text below it. */}
      <svg
        viewBox="10 1 12 30"
        fill="currentColor"
        className="h-[1.2em] text-up"
        aria-hidden="true"
      >
        <path d={PATH} />
      </svg>
      <span className="font-semibold tracking-[-0.03em]">vane</span>
    </span>
  );
}
