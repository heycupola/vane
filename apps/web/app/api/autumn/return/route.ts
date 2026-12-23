import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { refreshPlan } from "@/lib/billing";

const TRIES = 4;

/** Where checkout sends people back to. Autumn may hear from Stripe a moment after they arrive. */
export async function GET() {
  const user = await requireUser();
  let paid = false;
  for (let left = TRIES; left > 0 && !paid; left--) {
    try {
      paid = await refreshPlan(user.id);
    } catch (error) {
      console.error(error);
    }
    if (!paid && left > 1) await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  redirect(paid ? "/dashboard" : "/dashboard?confirming");
}
