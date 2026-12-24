import { describe, expect, test } from "bun:test";
import { NOTICE_LENGTH, noticeTime, readNotice } from "./notices";

const NOW = 1_798_034_400; // Dec 23, 2026, 14:00 UTC

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe("readNotice", () => {
  test("starts now and stays, unless told otherwise", () => {
    expect(readNotice(form({ text: " Hello ", starts_at: "", ends_at: "" }), NOW)).toEqual({
      text: "Hello",
      starts_at: NOW,
      ends_at: null,
    });
    expect(
      readNotice(
        form({ text: "Upgrade", starts_at: String(NOW + 60), ends_at: String(NOW + 120) }),
        NOW,
      ),
    ).toEqual({ text: "Upgrade", starts_at: NOW + 60, ends_at: NOW + 120 });
  });

  test("counts a line break once", () => {
    const text = `${"a".repeat(NOTICE_LENGTH - 2)}\r\nb`;
    expect(readNotice(form({ text }), NOW)).toHaveProperty("text");
  });

  test("refuses what makes no sense", () => {
    const refused: Record<string, string>[] = [
      { text: "  " },
      { text: "a".repeat(NOTICE_LENGTH + 1) },
      { text: "a", ends_at: String(NOW) },
      { text: "a", starts_at: String(NOW + 60), ends_at: String(NOW + 60) },
      { text: "a", starts_at: String(NOW + 400 * 86_400) },
      { text: "a", starts_at: "NaN" },
      { text: "a", ends_at: "-5" },
    ];
    for (const fields of refused) {
      expect(readNotice(form(fields), NOW)).toHaveProperty("error");
    }
  });
});

test("times read as they do on the status page", () => {
  const time = (starts_at: number, ends_at: number | null) =>
    noticeTime({ starts_at, ends_at }, NOW);
  expect(time(NOW, null)).toBe("Dec 23, 14:00 UTC");
  expect(time(NOW + 3600, NOW + 7200)).toBe("Planned: Dec 23, 15:00 to 16:00 UTC");
  expect(time(NOW - 3600, NOW + 86_400)).toBe("Dec 23, 13:00 to Dec 24, 14:00 UTC");
  expect(time(NOW - 14 * 3600, null)).toBe("Dec 23, 00:00 UTC");
});
