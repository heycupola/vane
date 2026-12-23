import type { Day, Override } from "@repo/db";
import { Ticks, uptime } from "@repo/ui/components/ticks";
import { Dial, Vane } from "@repo/ui/components/vane";
import { LABELS } from "@/lib/status";

const DAY_CHECKS = 1440;
const TODAY = 89;

const STATES: { status: Override; name: string; text: string }[] = [
  { status: "up", name: "Up", text: "The service answers. We ask once a minute." },
  { status: "degraded", name: "Degraded", text: "Some checks failed, or you flagged a problem." },
  { status: "down", name: "Down", text: "Two tries in a row went unanswered." },
];

const HEADLINES: Record<Override, string> = {
  up: "All systems operational",
  degraded: "Some systems are degraded",
  down: "Some systems are down",
};

const TONES: Record<Override, string> = {
  up: "text-soft",
  degraded: "text-degraded",
  down: "text-down",
};

/** How many of today's checks the API fails in each state. */
const API_TODAY: Record<Override, number> = { up: 0, degraded: 12, down: 96 };

/** Ninety days of made-up history: failed checks by day, everything else fine. */
function history(id: string, failures: Record<number, number>): Day[] {
  return Array.from({ length: 90 }, (_, day) => {
    const down = failures[day] ?? 0;
    return { service_id: id, day, up: DAY_CHECKS - down, degraded: 0, down };
  });
}

/** The switch that turns the demo. It only works inside an element with the class `stage`. */
export function Switch() {
  return (
    <fieldset className="grid min-w-0 justify-items-center gap-7">
      <legend className="sr-only">Turn the vane</legend>
      <Dial
        status="up"
        className="follow large h-auto w-full max-w-[15rem] drop-shadow-[0_18px_24px_rgb(20_40_30/0.08)] lg:max-w-[21rem]"
      />
      <div className="switch">
        {STATES.map(({ status, name }) => (
          <label key={status}>
            <input type="radio" name="state" value={status} defaultChecked={status === "up"} />
            <Vane status={status} className="size-3.5" />
            {name}
          </label>
        ))}
      </div>
      <p className="min-h-[3em] max-w-[19rem] text-center text-balance text-soft">
        {STATES.map(({ status, text }) => (
          <span key={status} data-when={status}>
            {text}
          </span>
        ))}
      </p>
    </fieldset>
  );
}

function Service({ name, status, days }: { name: string; status: Override; days: Day[] }) {
  return (
    <div className="border-t border-line px-4 pt-4.5 pb-4 sm:px-5">
      <p className="flex items-center justify-between gap-4 font-medium">
        {name}
        <span className={`flex items-center gap-2 font-normal ${TONES[status]}`}>
          {LABELS[status]}
          <Vane status={status} />
        </span>
      </p>
      <div className="mt-3.5 mb-2">
        <Ticks days={days} today={TODAY} />
      </div>
      <p className="flex justify-between gap-4 text-xs text-soft">
        <span>90 days ago</span>
        <span>{uptime(days)} uptime</span>
        <span>Today</span>
      </p>
    </div>
  );
}

/** A status page for an imaginary company, built from the real parts. */
export function Demo() {
  return (
    <figure
      data-gust
      aria-label="Example status page for Acme"
      className="card overflow-hidden shadow-[0_30px_60px_-40px_rgb(20_40_30/0.35)]"
    >
      <p className="flex flex-wrap justify-between gap-x-6 border-b border-line px-5 py-3 text-[0.8125rem] text-soft sm:px-6">
        status.acme.com
        <span>Last checked Dec 23, 14:00 UTC</span>
      </p>
      <div className="mx-auto max-w-[46rem] px-4 pt-8 pb-4 sm:px-6 sm:pt-14 sm:pb-14">
        <div className="flex items-center gap-4 px-1 sm:gap-7 sm:px-0">
          <Dial status="up" className="follow size-16 sm:size-[5.5rem]" />
          <p className="display text-[clamp(2rem,7.2vw,3.25rem)]">
            {STATES.map(({ status }) => (
              <span key={status} data-when={status}>
                {HEADLINES[status]}
              </span>
            ))}
          </p>
        </div>
        <div className="mt-8 rounded-2xl border border-line sm:mt-12 [&>:first-child]:border-t-0">
          <Service name="Website" status="up" days={history("website", { 31: 9 })} />
          {STATES.map(({ status }) => (
            <div key={status} data-when={status}>
              <Service
                name="API"
                status={status}
                days={history("api", { 22: 14, 58: 96, 59: 11, [TODAY]: API_TODAY[status] })}
              />
            </div>
          ))}
          <Service name="Webhooks" status="up" days={history("webhooks", { 74: 6 })} />
        </div>
      </div>
    </figure>
  );
}
