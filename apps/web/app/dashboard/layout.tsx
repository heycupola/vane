import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Credit } from "@/components/credit";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Projects",
  robots: { index: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireUser();
  return (
    <>
      {children}
      <footer className="sp-wrap flex justify-end pb-10 text-[0.9375rem] text-soft">
        <Credit />
      </footer>
    </>
  );
}
