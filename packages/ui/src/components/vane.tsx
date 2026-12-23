import type { Status } from "@repo/db";

/** The vane, with the eye it turns on. Its pivot is the origin. */
const VANE = "M0-20.5 4.4 0 0 10.5-4.4 0ZM0-1.65a1.65 1.65 0 1 0 0 3.3 1.65 1.65 0 0 0 0-3.3Z";
/** The word "vane": Host Grotesk Medium, outlined, with its baseline at zero. */
const WORD =
  "M210.7 0 25.9 -496H141.1L277 -104.6L412.3 -496H526.6L341.7 0Z M766.1 12Q708.1 12 667.7 -8.4Q627.3 -28.9 606.4 -63.1Q585.6 -97.3 585.6 -137Q585.6 -216.1 642.8 -258.9Q700 -301.6 793 -301.6Q835.1 -301.6 868 -295.4Q900.9 -289.1 921.6 -282.3V-305Q921.6 -363 890.1 -391.2Q858.6 -419.4 807.3 -419.4Q767.9 -419.4 738.1 -403.4Q708.3 -387.3 700.4 -347.1H594.3Q600.3 -400.6 630.4 -436.3Q660.6 -472 706.9 -490Q753.3 -508 807.3 -508Q915.4 -508 973.5 -453.8Q1031.6 -399.6 1031.6 -305V-174.6Q1031.6 -137.4 1036.1 -120Q1040.6 -102.6 1051.2 -98.2Q1061.9 -93.9 1079.6 -93.9H1085.3V0H1061.1Q1010.6 0 977.4 -15Q944.1 -30 931 -74.6Q906.7 -37.6 865.9 -12.8Q825.1 12 766.1 12ZM788 -74.3Q826 -74.3 853.1 -92.6Q880.3 -110.9 896.6 -141.3Q913 -171.7 917 -207Q895.3 -213.4 864.9 -219.1Q834.6 -224.9 803.7 -224.9Q750.9 -224.9 723.7 -202.7Q696.6 -180.6 696.6 -144.7Q696.6 -114.3 720.7 -94.3Q744.9 -74.3 788 -74.3Z M1157.1 0V-496H1267.1V-417.4Q1291.6 -459.4 1334.6 -483.7Q1377.6 -508 1433.1 -508Q1523.7 -508 1575 -451.7Q1626.3 -395.4 1626.3 -283.9V0H1516.3V-273Q1516.3 -343 1487.5 -378.7Q1458.7 -414.4 1400.6 -414.4Q1342.9 -414.4 1305 -373.1Q1267.1 -331.9 1267.1 -256.4V0Z M1955.4 12Q1881.4 12 1824.6 -20.5Q1767.7 -53 1735.6 -110.9Q1703.4 -168.9 1703.4 -245.6Q1703.4 -323.4 1735.1 -382.6Q1766.7 -441.7 1824 -474.9Q1881.3 -508 1956.3 -508Q2029.4 -508 2083.9 -475.8Q2138.3 -443.6 2168.1 -389.6Q2198 -335.6 2198 -269.3Q2198 -259.3 2198 -247.4Q2198 -235.6 2196.4 -222.1H1783.7V-295.9H2087.7Q2084.7 -352.3 2047.6 -385Q2010.4 -417.7 1955.6 -417.7Q1916.9 -417.7 1883.9 -400.6Q1850.9 -383.4 1831.1 -349.5Q1811.4 -315.6 1811.4 -264.3V-236.1Q1811.4 -185.7 1831 -150.4Q1850.6 -115 1883.2 -96.9Q1915.9 -78.9 1954.9 -78.9Q1998.9 -78.9 2028.9 -98.9Q2058.9 -118.9 2073.1 -152.9H2184Q2170.9 -106.1 2139.3 -68.7Q2107.7 -31.3 2061.1 -9.6Q2014.6 12 1955.4 12Z";

/**
 * The mark: the vane, small. It points up, leans or lies flat with `status`, or with the nearest
 * `data-status` above it.
 */
export function Mark({
  status,
  label,
  className,
}: {
  status?: Status;
  /** What the mark says, when no words next to it say so. */
  label?: string;
  className?: string;
}) {
  return (
    <svg
      className={className ? `mark ${className}` : "mark"}
      data-status={status}
      viewBox="-10.5 -20.5 31 31"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d="M0-20.5 5.4 0 0 10.5-5.4 0Z" />
    </svg>
  );
}

/** The name: the vane and the word, drawn as one piece. */
export function Lockup({ className }: { className?: string }) {
  return (
    <svg
      className={className ? `lockup ${className}` : "lockup"}
      viewBox="-6 -943 2751 1054"
      role="img"
      aria-label="Vane"
    >
      <path fillRule="evenodd" transform="translate(147.8 -248) scale(33.6)" d={VANE} />
      <path transform="translate(535.7 0)" d={WORD} />
    </svg>
  );
}

/**
 * The vane on its mast, with the quarter it turns through: up, leaning, flat. The pivot is at
 * 94, 316 of its 410 by 410 box, and the mast runs down out of it.
 */
export function Rig({ className }: { className?: string }) {
  return (
    <svg
      className={className ? `rig ${className}` : "rig"}
      viewBox="-94 -316 410 410"
      aria-hidden="true"
    >
      <path className="arc" d="M0-292A292 292 0 0 1 292 0" />
      <path className="stops" d="M0-285V-299M201.5-201.5 211.4-211.4M285 0H299" />
      <path className="mast" d="M0 7V4000" />
      <g className="turn">
        <path className="lit" fillRule="evenodd" d="M0-250-11 0 0 70ZM0-4A4 4 0 0 0 0 4Z" />
        <path className="shade" fillRule="evenodd" d="M0-250 11 0 0 70ZM0-4A4 4 0 0 1 0 4Z" />
      </g>
      <circle className="pin" r="1.5" />
    </svg>
  );
}
