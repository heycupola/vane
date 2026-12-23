import { type Day, HISTORY_DAYS, type Status } from "@repo/db";

const DATE = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });

/** A day leans if anything went wrong, and falls once 5% of its checks failed. */
export function dayStatus(day: Day | undefined): Status {
  if (!day) return "unknown";
  const total = day.up + day.degraded + day.down;
  if (total === 0) return "unknown";
  if (day.down * 20 >= total) return "down";
  return day.down + day.degraded > 0 ? "degraded" : "up";
}

/** Share of checks that got an answer, floored so 99.999% never reads as 100%. */
export function uptime(days: Day[]): string | null {
  let total = 0;
  let down = 0;
  for (const day of days) {
    total += day.up + day.degraded + day.down;
    down += day.down;
  }
  if (total === 0) return null;
  return `${Math.floor(((total - down) * 10_000) / total) / 100}%`;
}

export function Ticks({ days, today }: { days: Day[]; today: number }) {
  const byDay = new Map(days.map((day) => [day.day, day]));
  return (
    <div className="ticks" aria-hidden="true">
      {Array.from({ length: HISTORY_DAYS }, (_, index) => {
        const day = today - HISTORY_DAYS + 1 + index;
        const entry = byDay.get(day);
        const share = entry && uptime([entry]);
        return (
          <i
            key={day}
            className={dayStatus(entry)}
            data-tip={share ? `${DATE.format(day * 86_400_000)} · ${share}` : undefined}
          />
        );
      })}
    </div>
  );
}
