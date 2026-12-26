import { expect, test } from "bun:test";
import { currentStatus, headline, overallStatus } from "./status";

// The same cases as `headline_follows_the_worst_service` in apps/edge/src/page.rs.
test("the headline follows the worst service", () => {
  expect(headline([])).toEqual({ status: "unknown", text: "No services yet" });
  expect(headline(["up"])).toEqual({ status: "up", text: "All systems operational" });
  expect(headline(["up", "degraded"])).toEqual({
    status: "degraded",
    text: "Some systems are degraded",
  });
  expect(headline(["up", "degraded", "down"])).toEqual({
    status: "down",
    text: "Some systems are down",
  });
  expect(headline(["down", "down"])).toEqual({ status: "down", text: "All systems down" });
});

test("a service that was never checked does not cloud the others", () => {
  expect(headline(["unknown", "up"]).status).toBe("up");
  expect(headline(["unknown", "unknown"])).toEqual({
    status: "unknown",
    text: "Waiting for the first check",
  });
});

test("a status set by hand counts, and the failing check under it does not", () => {
  const services = [{ status: "down", override: "up" } as const];
  expect(headline(services.map(currentStatus)).status).toBe("up");
  expect(overallStatus(services)).toBe("up");
});
