import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Projects",
  robots: { index: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireUser();
  return children;
}
