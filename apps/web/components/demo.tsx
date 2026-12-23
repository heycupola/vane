import type { Day } from "@repo/db";
import { Ticks, uptime } from "@repo/ui/components/ticks";
import { Vane } from "@repo/ui/components/vane";

const DAY_CHECKS = 1440;

/** Ninety days of made-up history: failed checks by day, everything else fine. */
function history(id: string, failures: Record<number, number>): Day[] {
  return Array.from({ length: 90 }, (_, day) => {
    const down = failures[day] ?? 0;
    return { service_id: id, day, up: DAY_CHECKS - down, degraded: 0, down };
  });
}

const SERVICES = [
  { name: "Website", days: history("website", { 31: 9 }) },
  { name: "API", days: history("api", { 22: 14, 58: 96, 59: 11 }) },
  { name: "Webhooks", days: history("webhooks", { 74: 6 }) },
];

/** A status page for an imaginary company, built from the real parts. */
export function Demo() {
  return (
    <figure
      data-gust
      aria-label="Example status page for Acme: all systems operational"
      className="rounded-xl border border-line bg-raised px-5 pt-6 sm:px-8 sm:pt-8"
    >
      <p className="text-[0.8125rem] text-soft">status.acme.com</p>
      <p className="mt-5 mb-7 flex items-center gap-3 text-2xl font-[550] tracking-[-0.035em]">
        <Vane status="up" className="size-7" />
        All systems operational
      </p>
      {SERVICES.map(({ name, days }) => (
        <div key={name} className="border-t border-line py-5">
          <p className="mb-3 flex justify-between gap-4 font-medium">
            {name}
            <span className="font-normal text-soft">{uptime(days)}</span>
          </p>
          <Ticks days={days} today={89} />
        </div>
      ))}
    </figure>
  );
}
