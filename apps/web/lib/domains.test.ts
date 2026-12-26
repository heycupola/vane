import { afterEach, expect, mock, test } from "bun:test";

mock.module("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({
    env: { CLOUDFLARE_API_TOKEN: "t", CLOUDFLARE_ZONE_ID: "z", ROOT_DOMAIN: "vane.dev" },
  }),
}));
const {
  createHostname,
  deleteHostname,
  domainTarget,
  hostnameStatus,
  pageAddress,
  pageUrl,
  pictureUrl,
  pointsAt,
} = await import("./domains");

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Answers each request in turn, and records what was asked. */
function cloudflare(...replies: { status?: number; body: unknown }[]) {
  const calls: string[] = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${new URL(url).pathname}${new URL(url).search}`);
    const reply = replies.shift();
    return Response.json(reply?.body, { status: reply?.status ?? 200 });
  }) as typeof fetch;
  return calls;
}

test("registers a hostname", async () => {
  const calls = cloudflare({ body: { success: true, result: { id: "h1" } } });
  expect(await createHostname("status.acme.com")).toBe("h1");
  expect(calls).toEqual(["POST /client/v4/zones/z/custom_hostnames"]);
});

test("reuses a hostname that is already registered", async () => {
  cloudflare(
    { status: 409, body: { success: false, errors: [{ code: 1406, message: "Duplicate" }] } },
    { body: { success: true, result: [{ id: "h2", hostname: "status.acme.com" }] } },
  );
  expect(await createHostname("status.acme.com")).toBe("h2");
});

test("says why Cloudflare refused", async () => {
  cloudflare(
    { status: 400, body: { success: false, errors: [{ code: 1411, message: "Bad name" }] } },
    { body: { success: true, result: [] } },
  );
  expect(createHostname("status.acme.com")).rejects.toThrow("1411 Bad name");
});

test("is active only once the certificate is too", async () => {
  cloudflare(
    {
      body: { success: true, result: { status: "active", ssl: { status: "pending_validation" } } },
    },
    { body: { success: true, result: { status: "active", ssl: { status: "active" } } } },
  );
  expect(await hostnameStatus("h1")).toBe("pending");
  expect(await hostnameStatus("h1")).toBe("active");
});

test("treats an already deleted hostname as deleted", async () => {
  cloudflare({ status: 404, body: { success: false, errors: [] } });
  await deleteHostname("h1");
});

test("gives every project an address, and its own domain once that works", () => {
  const project = { slug: "acme", domain: "status.acme.com" };
  expect(pageAddress({ ...project, domain_status: "pending" })).toBe("vane.dev/s/acme");
  expect(pageAddress({ ...project, domain_status: "active" })).toBe("status.acme.com");
});

test("links to a page, and to its picture where its visitors get it", () => {
  const project = { id: "p1", slug: "acme", domain: "status.acme.com", logo_at: 1700000000 };
  expect(pageUrl({ ...project, domain_status: "pending" })).toBe("https://vane.dev/s/acme");
  expect(pictureUrl({ ...project, domain_status: "pending" })).toBe(
    "https://vane.dev/_vane/logo/p1?v=1700000000",
  );
  expect(pictureUrl({ ...project, domain_status: "active" })).toBe(
    "https://status.acme.com/_vane/logo/p1?v=1700000000",
  );
  expect(pictureUrl({ ...project, domain_status: "active", logo_at: null })).toBeNull();
});

test("only accepts a record that points at this very project", async () => {
  const target = domainTarget({ id: "p1" });
  expect(target).toBe("p1.vane.dev");
  cloudflare(
    { body: { Status: 0, Answer: [{ type: 5, data: "P1.vane.dev." }] } },
    { body: { Status: 0, Answer: [{ type: 5, data: "p2.vane.dev." }] } },
    { body: { Status: 3 } },
  );
  expect(await pointsAt("status.acme.com", target)).toBe(true);
  expect(await pointsAt("status.acme.com", target)).toBe(false);
  expect(await pointsAt("status.acme.com", target)).toBe(false);
});
