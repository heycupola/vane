import { getCloudflareContext } from "@opennextjs/cloudflare";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { queueWelcome } from "@/lib/mail";

// Bindings only exist while a request is running, so this cannot be a module constant.
export function getAuth() {
  const { env } = getCloudflareContext();
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: env.DB,
    socialProviders: {
      github: {
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
      },
    },
    // Better Auth compares the tables with its own schema once per instance, and there is a new
    // instance for every request: three trips to the database before the first question. The
    // migrations in packages/db are what keeps the tables right.
    advanced: { database: { validateSchema: false, joins: true } },
    // Who is signed in is kept in a signed cookie for five minutes, so most requests need not ask
    // the database. Signing out removes the cookie.
    session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
    databaseHooks: {
      user: {
        create: {
          // Nobody is kept from signing in because of an email.
          after: async ({ id }) => {
            await queueWelcome(id).run().catch(console.error);
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

export const getUser = cache(async () => {
  // Reading headers first marks the page as dynamic before the build asks for bindings.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session?.user ?? null;
});

export async function requireUser() {
  return (await getUser()) ?? redirect("/login");
}
