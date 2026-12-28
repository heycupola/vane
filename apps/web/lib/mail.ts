import { db, now } from "@/lib/db";

/**
 * Emails this app has news for. It only writes them down: `apps/edge` writes the rest, and draws
 * and sends them all within a minute or so. Keep in step with `Mail` in apps/edge/src/mail.rs.
 */
export type Mail =
  | { kind: "welcome" }
  | { kind: "live" }
  | { kind: "overdue"; until: number }
  | { kind: "ended"; until: number };

/** Runs in the batch with the change it is about, before it, for an account that has `paid` or not. */
export const queueForPlan = (userId: string, mail: Mail, paid: boolean) =>
  db()
    .prepare(
      `INSERT INTO mails (id, user_id, mail, created_at)
       SELECT ?1, id, ?2, ?3 FROM "user" WHERE id = ?4
         AND EXISTS (SELECT 1 FROM plans WHERE user_id = ?4 AND paid = 1) = ?5`,
    )
    .bind(crypto.randomUUID(), JSON.stringify(mail), now(), userId, paid ? 1 : 0);

/**
 * For an account that is about to pay for only this many domains on top of the one in the plan:
 * those that go offline because of it, the newest first to go. Without any it writes nothing.
 */
export const queueForDomains = (userId: string, included: number, extra: number) =>
  db()
    .prepare(
      `INSERT INTO mails (id, user_id, mail, created_at)
       SELECT ?1, ?2, json_object('kind', 'unpaid', 'domains', json_group_array(domain)), ?3
       FROM (SELECT domains.domain, status FROM domains JOIN projects ON projects.id = project_id
             WHERE user_id = ?2 ORDER BY domains.created_at, domains.domain LIMIT -1 OFFSET ?4)
       WHERE status = 'active'
         AND EXISTS (SELECT 1 FROM plans WHERE user_id = ?2 AND paid = 1 AND domains > ?5)
       HAVING count(*) > 0`,
    )
    .bind(crypto.randomUUID(), userId, now(), included + extra, extra);

/** For someone who just signed up. */
export const queueWelcome = (userId: string) =>
  db()
    .prepare("INSERT OR IGNORE INTO mails (id, user_id, mail, created_at) VALUES (?, ?, ?, ?)")
    .bind(`welcome:${userId}`, userId, JSON.stringify({ kind: "welcome" } satisfies Mail), now());
