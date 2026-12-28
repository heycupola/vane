import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Credit } from "@/components/credit";
import { ActionForm, SubmitButton } from "@/components/form";
import { requireUser } from "@/lib/auth";
import { getPlan } from "@/lib/billing";
import { BILLING } from "@/lib/plan";
import { SUPPORT_EMAIL } from "@/lib/site";
import { openBilling } from "./actions";
import "@repo/ui/designs.css";

export const metadata: Metadata = {
  title: "Projects",
  robots: { index: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { paid } = await getPlan((await requireUser()).id);
  // At least as tall as the window, so the credit rests at the foot of a short page.
  return (
    <div className="dash flex min-h-svh flex-col">
      {children}
      <footer className="sp-wrap mt-auto flex justify-end gap-7 pb-10 text-[0.9375rem] text-soft">
        {BILLING && paid && (
          <ActionForm action={openBilling}>
            <SubmitButton className="quiet">Billing</SubmitButton>
          </ActionForm>
        )}
        {BILLING && (
          <a href={`mailto:${SUPPORT_EMAIL}`} className="quiet">
            Support
          </a>
        )}
        <Credit />
      </footer>
    </div>
  );
}
