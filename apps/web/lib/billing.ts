import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cache } from "react";
import { hasPaid } from "@/lib/autumn";
import { db, now } from "@/lib/db";
import { BILLING, GRACE_DAYS } from "@/lib/plan";

/**
 * Until when someone who has not paid stays live, in Unix seconds. In the past, they are not.
 * Infinity is an account from before billing, while nobody can pay yet.
 */
export type Plan = { paid: boolean; liveUntil: number };

const GRACE_SECONDS = GRACE_DAYS * 86_400;

/** Whether anyone can pay: only once both of Autumn's secrets are set. See DEPLOY.md. */
export function paymentsOpen(): boolean {
  const { env } = getCloudflareContext();
  return Boolean(env.AUTUMN_SECRET_KEY && env.AUTUMN_WEBHOOK_SECRET);
}

/**
 * The plan of an account, from our own database. The first look writes its row, which is what
 * takes an unpaid account offline. One that had projects before billing gets the grace period,
 * but not before it can pay: until then it has no row, and stays live.
 */
export const getPlan = cache(async (userId: string): Promise<Plan> => {
  if (!BILLING) return { paid: true, liveUntil: 0 };
  const [, plans] = await db().batch<{ paid: number; live_until: number }>([
    db()
      .prepare(
        `INSERT OR IGNORE INTO plans (user_id, live_until)
         SELECT ?1, CASE WHEN has_projects THEN ?2 ELSE 0 END
         FROM (SELECT EXISTS (SELECT 1 FROM projects WHERE user_id = ?1) AS has_projects)
         WHERE ?3 OR NOT has_projects`,
      )
      .bind(userId, now() + GRACE_SECONDS, paymentsOpen() ? 1 : 0),
    db().prepare("SELECT paid, live_until FROM plans WHERE user_id = ?").bind(userId),
  ]);
  const plan = plans?.results[0];
  return { paid: plan?.paid === 1, liveUntil: plan?.live_until ?? Infinity };
});

/** Whether an account's status pages are public. `apps/edge` asks the same of the row. */
export const isLive = ({ paid, liveUntil }: Plan) => paid || liveUntil > now();

/** Asks Autumn whether someone has paid and writes it down. */
export async function refreshPlan(userId: string): Promise<boolean> {
  const paid = await hasPaid(userId);
  await (
    paid
      ? db()
          .prepare(
            `INSERT INTO plans (user_id, paid) SELECT id, 1 FROM "user" WHERE id = ?
             ON CONFLICT DO UPDATE SET paid = 1`,
          )
          .bind(userId)
      : db()
          .prepare("UPDATE plans SET paid = 0, live_until = ? WHERE user_id = ? AND paid = 1")
          .bind(now() + GRACE_SECONDS, userId)
  ).run();
  return paid;
}
