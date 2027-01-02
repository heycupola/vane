import { type Day, HISTORY_DAYS, type Status } from "@repo/db";
import { dayStatus, uptime } from "@repo/ui/components/ticks";
import { headline } from "./status";

/**
 * A service as the preview of a status page draws it: its name, its uptime, and its days as one
 * letter each, oldest first. A point is a day without checks.
 */
export type Row = { name: string; days: string; uptime: string | null };

const LETTERS: Record<Status, string> = { up: "u", degraded: "g", down: "d", unknown: "." };

/** The class of the tick each letter stands for. A point has none. */
export const TICKS: Record<string, string | undefined> = { u: "up", g: "degraded", d: "down" };

export function previewRow(name: string, days: Day[], today: number): Row {
  const byDay = new Map(days.map((day) => [day.day, day]));
  let letters = "";
  for (let day = today - HISTORY_DAYS + 1; day <= today; day++) {
    letters += LETTERS[dayStatus(byDay.get(day))];
  }
  return { name, days: letters, uptime: uptime(days) };
}

function sample(name: string, share: string, trouble: Record<number, string>): Row {
  const days = Array.from({ length: HISTORY_DAYS }, (_, day) => trouble[day] ?? "u");
  return { name, days: days.join(""), uptime: share };
}

/**
 * What the preview shows for a project without services. Its own page would be an overcast sky
 * with nothing under it, which says little about a design.
 */
export const SAMPLE: Row[] = [
  sample("Calls", "99.98%", { 23: "g" }),
  sample("Line pages", "99.91%", { 47: "d", 71: "g" }),
  sample("Website", "100%", {}),
];

/** The weather a preview can be asked for. */
export type Weather = Exclude<Status, "unknown">;

/** The weather a preview opens in: the one its page is in, or a clear sky over nothing to report. */
export function weatherNow(statuses: Status[]): Weather {
  const { status } = headline(statuses);
  return status === "unknown" ? "up" : status;
}

/**
 * The statuses a preview shows in a weather. In the weather its page is in, they are the ones the
 * services have. In another, the first service is in it and the others are up.
 */
export function inWeather(statuses: Status[], weather: Weather): Status[] {
  if (headline(statuses).status === weather) return statuses;
  return statuses.map((_, index) => (index ? "up" : weather));
}
