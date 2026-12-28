import { Lockup, Mark } from "@repo/ui/components/vane";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Credit } from "@/components/credit";
import { SubmitButton } from "@/components/form";
import { getAuth, getUser } from "@/lib/auth";
import { BILLING } from "@/lib/plan";

export const metadata: Metadata = { title: "Sign in", alternates: { canonical: "/login" } };

async function signIn() {
  "use server";
  const { url } = await getAuth().api.signInSocial({
    body: { provider: "github", callbackURL: "/dashboard", errorCallbackURL: "/login" },
    headers: await headers(),
  });
  redirect(url ?? "/login?error=unavailable");
}

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getUser()) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="hero all">
      <div className="sky" />
      <nav>
        <Link href="/" aria-label="Vane">
          <Lockup />
        </Link>
      </nav>
      <div className="door">
        <h1 className="display">Sign in</h1>
        <form action={signIn}>
          <SubmitButton className="plinth">
            <svg viewBox="0 0 16 16" fill="currentColor" className="size-4.5" aria-hidden="true">
              <path d="M8 0c4.420 0 8 3.580 8 8a8.013 8.013 0 0 1-5.450 7.590c-.4.080-.55-.17-.55-.38 0-.27.010-1.130.010-2.200 0-.75-.25-1.230-.54-1.480 1.780-.2 3.650-.88 3.650-3.950 0-.88-.31-1.590-.82-2.150.080-.2.360-1.020-.080-2.120 0 0-.67-.22-2.200.820-.64-.18-1.320-.27-2-.27s-1.360.090-2 .27c-1.530-1.030-2.200-.82-2.200-.82-.44 1.100-.16 1.920-.080 2.120-.51.560-.82 1.280-.82 2.150 0 3.060 1.860 3.750 3.640 3.950-.23.2-.44.550-.51 1.070-.46.210-1.610.550-2.330-.66-.15-.24-.6-.83-1.230-.82-.67.010-.27.380.010.530.340.190.730.900.820 1.130.16.450.68 1.310 2.690.940 0 .67.010 1.300.010 1.490 0 .21-.15.450-.55.380A7.995 7.995 0 0 1 0 8c0-4.420 3.580-8 8-8Z" />
            </svg>
            Continue with GitHub
          </SubmitButton>
        </form>
        {error ? (
          <p role="alert" className="font-medium">
            <Mark status="down" />
            GitHub did not sign you in. Please try again.
          </p>
        ) : (
          <p>This also creates new accounts.</p>
        )}
        {BILLING && (
          <p className="agree">
            <span>
              By signing in you agree to the <Link href="/terms">Terms</Link> and{" "}
              <Link href="/privacy">Privacy Policy</Link>.
            </span>
          </p>
        )}
      </div>
      <footer>
        <Credit />
      </footer>
    </main>
  );
}
