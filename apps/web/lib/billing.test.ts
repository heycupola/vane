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
    first: async () => sqlite.prepare(sql).get(...values),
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
const { countDomains, getProject } = await import("./db");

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
  expect(await refreshPlan("new")).toEqual({ paid: true, overdue: false, domains: 0 });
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

test("takes the newest domains offline when fewer are paid for", async () => {
  sqlite.run(
    `INSERT INTO domains (domain, project_id, status, created_at)
     VALUES ('c.com', 1, 'active', 3), ('a.com', 1, 'pending', 1), ('b.com', 1, 'active', 2)`,
  );
  const covered = async () => {
    const found = await getProject("old", "1");
    return [found?.project.address, ...(found?.domains ?? []).map((one) => one.covered)];
  };
  expect(await countDomains("old")).toBe(3);
  // Without a plan on record nothing is held back.
  expect(await covered()).toEqual(["b.com", 1, 1, 1]);
  sqlite.run("INSERT INTO plans (user_id, paid, domains) VALUES ('old', 1, 1)");
  expect(await covered()).toEqual(["b.com", 1, 1, 0]);
  sqlite.run("UPDATE plans SET domains = 0");
  expect(await covered()).toEqual([null, 1, 0, 0]);
  // In the week after a plan ends everything stays as it was.
  sqlite.run("UPDATE plans SET paid = 0");
  expect(await covered()).toEqual(["b.com", 1, 1, 1]);
});

const mails = (user: string) =>
  sqlite
    .query<{ mail: string }, [string]>("SELECT mail FROM mails WHERE user_id = ? ORDER BY rowid")
    .all(user)
    .map(({ mail }) => JSON.parse(mail));

test("writes one email for each change of plan", async () => {
  subscriptions = paid;
  await refreshPlan("new");
  await refreshPlan("new");
  expect(mails("new")).toEqual([{ kind: "live" }]);

  subscriptions = [{ ...paid[0], past_due: true }];
  await refreshPlan("new");
  await refreshPlan("new");
  subscriptions = paid;
  await refreshPlan("new");
  subscriptions = [];
  await refreshPlan("new");
  await refreshPlan("new");
  expect(mails("new").map(({ kind }) => kind)).toEqual(["live", "overdue", "live", "ended"]);
  expect(days({ liveUntil: mails("new")[3].until })).toBe(7);
  // Someone who never paid has nothing to lose, and one we do not know has no address.
  await refreshPlan("old");
  await refreshPlan("nobody");
  expect(sqlite.query("SELECT DISTINCT user_id FROM mails").all()).toEqual([{ user_id: "new" }]);
});

test("names the domains that go offline when fewer are paid for", async () => {
  sqlite.run(
    `INSERT INTO domains (domain, project_id, status, created_at)
     VALUES ('a.com', 1, 'active', 1), ('b.com', 1, 'active', 2), ('c.com', 1, 'pending', 3)`,
  );
  subscriptions = paid;
  balances = { domains: { granted: 2 } };
  await refreshPlan("old");
  // Only one that is not connected yet is left out, which is no news.
  balances = { domains: { granted: 1 } };
  await refreshPlan("old");
  expect(mails("old")).toEqual([{ kind: "live" }]);
  balances = {};
  await refreshPlan("old");
  await refreshPlan("old");
  expect(mails("old").slice(1)).toEqual([{ kind: "unpaid", domains: ["b.com"] }]);
});
