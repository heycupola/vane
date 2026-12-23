import { Logo } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SubmitButton } from "@/components/form";
import { requireUser } from "@/lib/auth";
import { signOut } from "./actions";

export const metadata: Metadata = {
  title: "Projects",
  robots: { index: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <header className="column flex items-center justify-between gap-4 py-6">
        <Link href="/dashboard">
          <Logo className="text-lg" />
        </Link>
        <form action={signOut} className="flex min-w-0 items-center gap-4">
          <span className="truncate text-soft">{user.name}</span>
          <SubmitButton className="quiet whitespace-nowrap">Sign out</SubmitButton>
        </form>
      </header>
      <main className="column pt-12 pb-24">{children}</main>
    </>
  );
}
