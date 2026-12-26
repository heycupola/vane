import { expect, test } from "bun:test";
import { HISTORY_DAYS } from "@repo/db";
import { inWeather, previewRow, SAMPLE, weatherNow } from "./preview";

const day = (day: number, up: number, degraded: number, down: number) => ({
  service_id: "s",
  day,
  up,
  degraded,
  down,
});

test("a row has a letter for each day of the history, oldest first", () => {
  const today = 20_000;
  const row = previewRow(
    "API",
    [day(today, 1440, 0, 0), day(today - 1, 1300, 0, 140), day(today - 2, 1439, 1, 0)],
    today,
  );
  expect(row.name).toBe("API");
  expect(row.days).toHaveLength(HISTORY_DAYS);
  // A day without checks, then one that leaned, one that fell and one that held.
  expect(row.days.slice(-4)).toBe(".gdu");
  expect(row.uptime).toBe("96.75%");
});

test("a row without checks has no uptime to show", () => {
  const row = previewRow("Webhooks", [], 20_000);
  expect(row.days).toBe(".".repeat(HISTORY_DAYS));
  expect(row.uptime).toBeNull();
});

test("the sample services have a full history", () => {
  for (const row of SAMPLE) expect(row.days).toMatch(new RegExp(`^[ugd]{${HISTORY_DAYS}}$`));
});

test("a preview opens in the weather its page is in", () => {
  expect(weatherNow(["up", "degraded"])).toBe("degraded");
  expect(weatherNow(["up", "down"])).toBe("down");
  // Nothing to report is not a weather to design for.
  expect(weatherNow([])).toBe("up");
  expect(weatherNow(["unknown"])).toBe("up");
});

test("in the weather of the page, the preview shows the page", () => {
  const statuses = ["up", "unknown", "degraded"] as const;
  expect(inWeather([...statuses], "degraded")).toEqual([...statuses]);
});

test("in another weather, the first service is in it and the others are up", () => {
  expect(inWeather(["up", "up", "degraded"], "down")).toEqual(["down", "up", "up"]);
  expect(inWeather(["up", "up", "degraded"], "up")).toEqual(["up", "up", "up"]);
  expect(inWeather(["down"], "degraded")).toEqual(["degraded"]);
});
