import { describe, expect, test } from "bun:test";
import { parseDomain, parseUrl, slugify } from "./input";

describe("slugify", () => {
  test("makes a subdomain out of a name", () => {
    expect(slugify("Acme Cloud!")).toBe("acme-cloud");
    expect(slugify("Crème Brûlée")).toBe("creme-brulee");
    expect(slugify("pıxel")).toBe("pixel");
    expect(slugify("a".repeat(39) + " b")).toBe("a".repeat(39));
  });

  test("refuses reserved and empty names", () => {
    expect(slugify("API")).toBeNull();
    expect(slugify("日本")).toBeNull();
  });
});

describe("parseUrl", () => {
  test("assumes https and keeps paths", () => {
    expect(parseUrl("acme.com/health?x=1#top")).toBe("https://acme.com/health?x=1");
    expect(parseUrl("http://acme.com")).toBe("http://acme.com/");
  });

  test("refuses what we cannot or should not check", () => {
    for (const value of [
      "localhost:3000",
      "http://127.0.0.1",
      "http://2130706433",
      "http://[::1]",
      "ftp://acme.com",
      "javascript:alert(1)",
      "https://user:pass@acme.com",
      "not a url",
    ]) {
      expect(parseUrl(value)).toBeNull();
    }
  });
});

describe("parseDomain", () => {
  test("takes a hostname or a pasted URL", () => {
    expect(parseDomain("Status.Acme.com", "vane.dev")).toBe("status.acme.com");
    expect(parseDomain("https://status.acme.com/", "vane.dev")).toBe("status.acme.com");
  });

  test("refuses our own domain and bare names", () => {
    expect(parseDomain("vane.dev", "vane.dev")).toBeNull();
    expect(parseDomain("other.vane.dev", "vane.dev")).toBeNull();
    expect(parseDomain("acme", "vane.dev")).toBeNull();
  });
});
