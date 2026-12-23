import { Logo, Vane } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <header className="column py-6">
        <Link href="/" className="inline-block">
          <Logo className="text-lg" />
        </Link>
      </header>
      <main className="column flex flex-1 flex-col justify-center pb-32">
        <Vane className="size-11 rotate-[205deg] text-soft" />
        <h1 className="title mt-8">Wrong direction.</h1>
        <p className="mt-4 text-soft">There is no page at this address.</p>
        <Link href="/" className="button mt-8 self-start">
          Go home
        </Link>
      </main>
    </>
  );
}
