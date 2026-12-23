interface CloudflareEnv {
  DB: D1Database;
  ROOT_DOMAIN: string;
  BETTER_AUTH_URL: string;
  SEARCHABLE?: string;
  GOOGLE_SITE_VERIFICATION?: string;
  BETTER_AUTH_SECRET: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_ZONE_ID?: string;
}
