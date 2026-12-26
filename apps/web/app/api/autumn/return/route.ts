import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { refreshPlan } from "@/lib/billing";

/**
 * Where checkout sends people back to. Autumn may hear from Stripe a moment after they arrive;
 * then the dashboard says so, and keeps asking.
 */
export async function GET() {
  const user = await requireUser();
  const paid = await refreshPlan(user.id).catch((error: unknown) => {
    console.error(error);
    return false;
  });
  redirect(`/dashboard?checkout=${paid ? "paid" : "confirming"}`);
}
