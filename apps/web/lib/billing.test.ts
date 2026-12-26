import { Database } from "bun:sqlite";
import { beforeEach, expect, mock, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import * as plan from "./plan";

const MIGRATIONS = new URL("../../../packages/db/migrations/", import.meta.url);
let sqlite: Database;
let subscriptions: object[] = [];
let balances: object = {};
let webhookSecret: string | undefined;

/** As much of D1 as billing uses. */
function prepare(sql: string) {
  let values: (string | number)[] = [];
  const statement = {
    bind: (...bound: (string | number)[]) => {
      values = bound;
      return statement;
    },
    run: async () => ({ results: sqlite.prepare(sql).all(...values) }),
  };
  return statement;
}
const batch = (statements: ReturnType<typeof prepare>[]) =>
  Promise.all(statements.map((statement) => statement.run()));

mock.module("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({
    env: {
      DB: { prepare, batch },
      AUTUMN_SECRET_KEY: "k",
      AUTUMN_WEBHOOK_SECRET: webhookSecret,
    },
  }),
}));
mock.module("./plan", () => ({ ...plan, BILLING: true }));
const { getPlan, refreshPlan } = await import("./billing");

beforeEach(() => {
  balances = {};
  webhookSecret = "whsec_k";
  sqlite = new Database(":memory:");
  for (const name of readdirSync(MIGRATIONS).sort()) {
    sqlite.run(readFileSync(new URL(name, MIGRATIONS), "utf8"));
  }
  for (const id of ["old", "new"]) {
    sqlite.run(
      `INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt)
       VALUES (?1, ?1, ?1, 1, 0, 0)`,
      [id],
    );
  }
  sqlite.run(
    "INSERT INTO projects (id, user_id, name, slug, created_at) VALUES (1, 'old', 1, 1, 0)",
  );
  globalThis.fetch = (async () =>
    Response.json({ subscriptions, balances })) as unknown as typeof fetch;
});

const paid = [{ plan_id: "vane_hosted", status: "active", past_due: false }];
const days = ({ liveUntil }: { liveUntil: number }) =>
  Math.round((liveUntil - Date.now() / 1000) / 86_400);

test("a new account is not live, and one from before billing has a week", async () => {
  expect(await getPlan("new")).toEqual({ paid: false, domains: 0, liveUntil: 0 });
  const old = await getPlan("old");
  expect(old.paid).toBe(false);
  expect(days(old)).toBe(7);
});

test("nobody loses their page while they cannot pay, and nobody new gets one", async () => {
  webhookSecret = undefined;
  expect(await getPlan("old")).toEqual({ paid: false, domains: 0, liveUntil: Infinity });
  expect(await getPlan("new")).toEqual({ paid: false, domains: 0, liveUntil: 0 });
  // The status pages go by the rows: without one, an account is live.
  expect(sqlite.query("SELECT user_id FROM plans").all()).toEqual([{ user_id: "new" }]);

  // A project made in the meantime does not count as one from before billing.
  sqlite.run(
    "INSERT INTO projects (id, user_id, name, slug, created_at) VALUES (2, 'new', 2, 2, 0)",
  );
  webhookSecret = "whsec_k";
  expect(days(await getPlan("old"))).toBe(7);
  expect(await getPlan("new")).toEqual({ paid: false, domains: 0, liveUntil: 0 });
});

test("a plan that ends leaves a week, once", async () => {
  await getPlan("new");
  subscriptions = [];
  await refreshPlan("new");
  expect(await getPlan("new")).toEqual({ paid: false, domains: 0, liveUntil: 0 });

  subscriptions = paid;
  expect(await refreshPlan("new")).toEqual({ paid: true, domains: 0 });
  expect((await getPlan("new")).paid).toBe(true);

  subscriptions = [];
  expect((await refreshPlan("new")).paid).toBe(false);
  const ended = await getPlan("new");
  expect(ended.paid).toBe(false);
  expect(days(ended)).toBe(7);

  sqlite.run("UPDATE plans SET live_until = 5 WHERE user_id = 'new'");
  await refreshPlan("new");
  expect((await getPlan("new")).liveUntil).toBe(5);
});

test("ignores a customer we do not know", async () => {
  subscriptions = paid;
  await refreshPlan("nobody");
  expect(sqlite.query("SELECT * FROM plans").all()).toEqual([]);
});

test("keeps how many extra domains are paid for", async () => {
  subscriptions = paid;
  balances = { domains: { granted: 2 } };
  await refreshPlan("new");
  expect((await getPlan("new")).domains).toBe(2);
  balances = { domains: { granted: 1 } };
  await refreshPlan("new");
  expect((await getPlan("new")).domains).toBe(1);
});
