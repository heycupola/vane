import type { Status } from "@repo/db";

const PATH = "M16 2l6.500 12H18v5.400l5 3.300V30l-7-4.700L9 30v-7.300l5-3.300V14H9.500z";

/** The mark. With a status it turns to point at it. */
export function Vane({
  status,
  label,
  className = "size-4",
}: {
  status?: Status;
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      className={status ? `vane ${className}` : className}
      data-status={status}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={PATH} />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {/* Cropped to the arrow, so the logo lines up with the text below it. */}
      <svg
        viewBox="9 2 14 28"
        fill="currentColor"
        className="h-[1.15em] text-up"
        aria-hidden="true"
      >
        <path d={PATH} />
      </svg>
      <span className="font-semibold tracking-[-0.03em]">vane</span>
    </span>
  );
}
