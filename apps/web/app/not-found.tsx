import { Dial, Logo } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <header className="spread py-5">
        <Link href="/" className="inline-block">
          <Logo className="text-lg" />
        </Link>
      </header>
      <main className="m-auto flex w-full max-w-[26rem] flex-col items-center px-5 pt-8 pb-28 text-center">
        <Dial className="size-28 text-soft [--turn:205deg]" />
        <h1 className="display mt-8 text-[clamp(2.75rem,10vw,4rem)]">
          Wrong <em>direction.</em>
        </h1>
        <p className="mt-4 text-soft">There is no page at this address.</p>
        <Link href="/" className="button mt-8">
          Go home
        </Link>
      </main>
    </>
  );
}
