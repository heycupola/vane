import { type Day, HISTORY_DAYS, type Status } from "@repo/db";
import { dayStatus, Ticks, uptime } from "@repo/ui/components/ticks";
import { Mark } from "@repo/ui/components/vane";
import { Fragment } from "react";
import { LABELS } from "@/lib/status";

type State = Exclude<Status, "unknown">;

const HEADLINES: Record<State, string> = {
  up: "All systems operational",
  degraded: "Some systems are degraded",
  down: "Some systems are down",
};

/** The day so far: checked once a minute since midnight. */
const SO_FAR = 840;

/**
 * The services of Fono, with a made-up history that the page calls sample data. `down` and
 * `degraded` map a day, counted from 90 days ago, to the minutes lost on it; `now` is the state
 * of the page in which the service is in trouble today.
 */
const SERVICES: {
  name: string;
  down: Record<number, number>;
  degraded: Record<number, number>;
  now?: State;
}[] = [
  { name: "Calls", down: { 45: 96 }, degraded: { 12: 10, 77: 10 } },
  {
    name: "Line pages",
    down: { 35: 79, 71: 150 },
    degraded: { 20: 71, 53: 71, 84: 71 },
    now: "down",
  },
  { name: "Website", down: {}, degraded: { 8: 17, 31: 17, 62: 17 }, now: "degraded" },
  { name: "Credits", down: { 78: 130 }, degraded: { 27: 12, 58: 12 } },
];

function history(service: (typeof SERVICES)[number], today: number, trouble: boolean): Day[] {
  return Array.from({ length: HISTORY_DAYS }, (_, index) => {
    const last = index === HISTORY_DAYS - 1;
    const total = last ? SO_FAR : 1440;
    let down = service.down[index] ?? 0;
    let degraded = service.degraded[index] ?? 0;
    if (last && trouble) {
      down = service.now === "down" ? 48 : 0;
      degraded = service.now === "degraded" ? 19 : 0;
    }
    return {
      service_id: service.name,
      day: today - HISTORY_DAYS + 1 + index,
      up: total - down - degraded,
      degraded,
      down,
    };
  });
}

function Row({
  name,
  days,
  today,
  when,
}: {
  name: string;
  days: Day[];
  today: number;
  when?: string;
}) {
  const status = dayStatus(days.at(-1));
  return (
    <article className="sp-row" data-when={when}>
      <h3 className="sp-n">{name}</h3>
      <Ticks days={days} today={today} />
      <p className="sp-uptime data">
        {uptime(days)}
        <span className="sp-unit"> uptime</span>
      </p>
      <p className="sp-state" data-status={status}>
        <Mark />
        {LABELS[status]}
      </p>
    </article>
  );
}

/**
 * A status page as Vane serves it, for the state chosen on the vane above: the same ticks,
 * marks and rows as the real page.
 */
export function Example({ today }: { today: number }) {
  return (
    <section
      aria-label="An example status page with sample data"
      className="sp-rows pt-18 max-sm:pt-12"
    >
      <p className="data text-soft">status.fono.so · Sample data</p>
      <h2 className="display mt-3 mb-11 text-[clamp(2rem,4vw,3.25rem)] max-sm:mb-6">
        {(Object.keys(HEADLINES) as State[]).map((state) => (
          <span key={state} data-when={state}>
            {HEADLINES[state]}
          </span>
        ))}
      </h2>
      {SERVICES.map((service) => {
        const calm = history(service, today, false);
        if (!service.now)
          return <Row key={service.name} name={service.name} days={calm} today={today} />;
        const others = (["up", "degraded", "down"] as const).filter((s) => s !== service.now);
        return (
          <Fragment key={service.name}>
            <Row name={service.name} days={calm} today={today} when={others.join(" ")} />
            <Row
              name={service.name}
              days={history(service, today, true)}
              today={today}
              when={service.now}
            />
          </Fragment>
        );
      })}
    </section>
  );
}
