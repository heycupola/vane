import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Credit } from "@/components/credit";
import { requireUser } from "@/lib/auth";
import "@repo/ui/designs.css";

export const metadata: Metadata = {
  title: "Projects",
  robots: { index: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireUser();
  // At least as tall as the window, so the credit rests at the foot of a short page.
  return (
    <div className="flex min-h-svh flex-col">
      {children}
      <footer className="sp-wrap mt-auto flex justify-end pb-10 text-[0.9375rem] text-soft">
        <Credit />
      </footer>
    </div>
  );
}
