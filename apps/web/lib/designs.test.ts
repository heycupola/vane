import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { DESIGNS, designName } from "@repo/db";

const styles = new URL("../../../packages/ui/src/styles/", import.meta.url);

describe("designs", () => {
  test("every stylesheet is a design, and the dashboard loads them all", () => {
    const files = readdirSync(new URL("designs/", styles)).sort();
    expect(files).toEqual(DESIGNS.map((key) => `${key}.css`).sort());
    const sheet = readFileSync(new URL("designs.css", styles), "utf8");
    const imported = [...sheet.matchAll(/designs\/([^"]+)\.css/g)].map((match) => match[1]);
    expect(imported).toEqual([...DESIGNS]);
  });

  test("are called by their keys", () => {
    expect(designName(null)).toBe("Meridian");
    expect(designName("blue-hour")).toBe("Blue hour");
    expect(new Set(DESIGNS.map(designName)).size).toBe(DESIGNS.length);
  });
});
