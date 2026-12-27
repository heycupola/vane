import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { refreshPlan } from "@/lib/billing";

/**
 * Where checkout sends people back to. Autumn may hear from Stripe a moment after they arrive;
 * then the dashboard says so, and keeps asking. After a plan that is the list of projects. After
 * a domain it is the settings of the project it is for, which know how many there should be now.
 */
export async function GET(request: NextRequest) {
  const user = await requireUser();
  const account = await refreshPlan(user.id).catch((error: unknown) => {
    console.error(error);
    return null;
  });
  const { searchParams } = request.nextUrl;
  const project = searchParams.get("project");
  if (project) {
    const domains = Number(searchParams.get("domains")) || 0;
    const domain = encodeURIComponent(searchParams.get("domain") ?? "");
    redirect(
      `/dashboard/${encodeURIComponent(project)}/settings?checkout=domain-${domains}&domain=${domain}`,
    );
  }
  redirect(`/dashboard?checkout=${account?.paid ? "paid" : "confirming"}`);
}
