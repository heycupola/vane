interface CloudflareEnv {
  DB: D1Database;
  ROOT_DOMAIN: string;
  ZONE_NAME: string;
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  AUTUMN_SECRET_KEY?: string;
  AUTUMN_WEBHOOK_SECRET?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_ZONE_ID?: string;
  /** "pretend" takes domains without telling Cloudflare. For copies that nobody relies on. */
  DOMAINS?: string;
}
