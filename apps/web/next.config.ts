import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";
import { unstable_readConfig } from "wrangler";

// Share one local database with apps/edge and packages/db.
void initOpenNextCloudflareForDev({ persist: { path: "../../.wrangler/state/v3" } });

// Pages are rendered at build time, so what they say about the site is settled here. The deploy
// scripts name the copy in CLOUDFLARE_ENV; without it this is local development.
const { vars } = unstable_readConfig({
  config: "wrangler.jsonc",
  env: process.env.CLOUDFLARE_ENV,
});

// Only our own scripts run, which keeps out the analytics that Cloudflare can add to a page. Next.js
// writes some of its scripts into the page, and needs eval in development.
const scripts = `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`;

const nextConfig: NextConfig = {
  env: {
    SITE_URL: new URL(String(vars.BETTER_AUTH_URL)).origin,
    SEARCHABLE: String(vars.SEARCHABLE ?? ""),
    BILLING: String(vars.BILLING ?? ""),
    GOOGLE_SITE_VERIFICATION: String(vars.GOOGLE_SITE_VERIFICATION ?? ""),
  },
  transpilePackages: ["@repo/db", "@repo/ui"],
  poweredByHeader: false,
  agentRules: false,
  // A page fetched in the last half minute, by a visit or by pointing at its link, is not fetched
  // again. An action that changes something clears this, and checks run once a minute anyway.
  experimental: { staleTimes: { dynamic: 30, static: 30 } },
  async redirects() {
    // The address this copy had before, whose links should keep working.
    if (!vars.MOVED_FROM) return [];
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: String(vars.MOVED_FROM).replaceAll(".", "\\.") }],
        destination: `${new URL(String(vars.BETTER_AUTH_URL)).origin}/:path*`,
        statusCode: 301,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          {
            key: "Content-Security-Policy",
            value: `${scripts}; frame-ancestors 'none'; base-uri 'self'; object-src 'none'`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
