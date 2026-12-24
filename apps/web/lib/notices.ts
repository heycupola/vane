/** What fits on a status page without becoming a blog post. */
export const NOTICE_LENGTH = 500;

const YEAR = 366 * 86_400;

type NewNotice = { text: string; starts_at: number; ends_at: number | null };

/** Unix seconds, null when left empty, or undefined when it is no time we can use. */
function time(value: FormDataEntryValue | null, now: number): number | null | undefined {
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{1,11}$/.test(value)) return undefined;
  const at = Number(value);
  return Math.abs(at - now) <= YEAR ? at : undefined;
}

/** A notice from its form. Without a start it starts now; without an end it stays until removed. */
export function readNotice(form: FormData, now: number): NewNotice | { error: string } {
  // A form sends line breaks as two characters, which would count twice.
  const text = String(form.get("text") ?? "")
    .replaceAll("\r\n", "\n")
    .trim();
  if (!text || text.length > NOTICE_LENGTH) {
    return { error: `Write a notice of up to ${NOTICE_LENGTH} characters.` };
  }
  const start = time(form.get("starts_at"), now);
  const end = time(form.get("ends_at"), now);
  if (start === undefined || end === undefined) return { error: "Choose times within a year." };
  const starts_at = start ?? now;
  if (end !== null && end <= Math.max(starts_at, now)) {
    return { error: "The end has to be in the future, and after the start." };
  }
  return { text, starts_at, ends_at: end };
}

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const TIME = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

/** The time a notice is about, as the status page writes it. Keep in step with `when` there. */
export function noticeTime(notice: { starts_at: number; ends_at: number | null }, now: number) {
  const start = new Date(notice.starts_at * 1000);
  let out = `${notice.starts_at > now ? "Planned: " : ""}${DATE.format(start)}, ${TIME.format(start)}`;
  if (notice.ends_at !== null) {
    const end = new Date(notice.ends_at * 1000);
    const sameDay = DATE.format(start) === DATE.format(end);
    out += ` to ${sameDay ? "" : `${DATE.format(end)}, `}${TIME.format(end)}`;
  }
  return `${out} UTC`;
}
