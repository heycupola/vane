# Deploying Vane

Vane runs on one Cloudflare account, as two copies: `production` and `dev`. Each has its own workers, database and secrets, set under `env` in the three `wrangler.jsonc` files. The settings above `env` are for local development only.

A copy works on `workers.dev` alone, except for customers' own domains. Status pages live at `<ROOT_DOMAIN>/s/<slug>`, so there `ROOT_DOMAIN` is the address of the edge worker. Step 2 puts the website and the status pages on one host of your own. The examples use `vane.example.com`, in the zone `example.com`; replace them with yours.

## 1. Database

```sh
bunx wrangler login
bunx wrangler d1 create vane
bunx wrangler d1 create vane-dev
```

Put each `database_id` it prints into the matching `env` of all three `wrangler.jsonc` files: `apps/web`, `apps/edge` and `packages/db`. Then create the tables:

```sh
cd packages/db
bun run db:migrate:remote
bun run db:migrate:remote:dev
```

## 2. Domain

Add the zone to Cloudflare and create two proxied DNS records. The address is a placeholder, because the worker answers before it is ever used:

| Type | Name     | Content |
| ---- | -------- | ------- |
| AAAA | `vane`   | `100::` |
| AAAA | `*.vane` | `100::` |

Customers point their domains at `<project id>.vane.example.com`, which the wildcard covers.

Point each production worker at the host. Under `env.production` in `apps/web/wrangler.jsonc`:

```jsonc
"routes": [{ "pattern": "vane.example.com/*", "zone_name": "example.com" }],
"vars": {
  "BETTER_AUTH_URL": "https://vane.example.com",
  "ROOT_DOMAIN": "vane.example.com",
  "ZONE_NAME": "example.com",
},
```

Under `env.production` in `apps/edge/wrangler.jsonc`:

```jsonc
// More specific than the website's route on the same host, so these two win.
"routes": [
  { "pattern": "vane.example.com/s/*", "zone_name": "example.com" },
  { "pattern": "vane.example.com/_vane/*", "zone_name": "example.com" },
],
"vars": { "ROOT_DOMAIN": "vane.example.com", "SITE_URL": "https://vane.example.com" },
```

When a copy moves, put its old host in `MOVED_FROM` in `apps/web/wrangler.jsonc` and it redirects to the new one.

## 3. Sign-in

Create a [GitHub OAuth app](https://github.com/settings/developers) with the callback `<BETTER_AUTH_URL>/api/auth/callback/github`, then set the secrets. Use `--env dev` for the dev copy:

```sh
cd apps/web
openssl rand -base64 32 | bunx wrangler secret put BETTER_AUTH_SECRET --env production
bunx wrangler secret put GITHUB_CLIENT_ID --env production
bunx wrangler secret put GITHUB_CLIENT_SECRET --env production
```

## 4. Custom domains

Skip this if projects do not need their own domains. The dashboard says so when it is not set up.

1. In the Cloudflare dashboard, open **SSL/TLS → Custom Hostnames**, enable Cloudflare for SaaS, and set the fallback origin to `vane.example.com`.
2. If the zone serves anything else, protect it before the next step. Under **Workers Routes**, add `*example.com/*` with the worker set to **None**. The routes from step 2 are more specific, so they still win.
3. Add `{ "pattern": "*/*", "zone_name": "example.com" }` to the routes in `apps/edge/wrangler.jsonc`. It catches customers' domains, and every proxied host in the zone that has no route of its own.
4. Create an API token with **Zone → SSL and Certificates → Edit** on this zone.
5. Put the zone's ID, from its **Overview** page, in `CLOUDFLARE_ZONE_ID`, under `env.production` in `apps/web/wrangler.jsonc`.
6. Set the token as a secret:

```sh
cd apps/web
bunx wrangler secret put CLOUDFLARE_API_TOKEN --env production
```

## 5. Payments

Skip this to run Vane for free, with every account live. With billing on, anyone can set up their pages, but they are public and checked only once the account has paid. What it costs and includes is in `apps/web/lib/plan.ts`.

Payments go through [Autumn](https://useautumn.com), which runs on your Stripe account. Push with `--safe`, which only adds what is missing. A plain `atmn push` makes the organization match `autumn.config.ts`, and that may remove the plans of another product in it.

1. Set the webhook addresses in `apps/web/autumn.config.ts` to your own, then create the plan, the extra custom domain it can be bought with and the webhooks. Without `--yes`, `push` only shows what it would change:

```sh
cd apps/web
bunx atmn login
bunx atmn push --safe          # the sandbox, where no money moves
bunx atmn push --safe --yes
```

2. Set the secrets. `atmn` writes the signing secret of a new webhook to your env file. Use `--env dev` for the dev copy, with a key that starts with `am_sk_test_`:

```sh
bunx wrangler secret put AUTUMN_SECRET_KEY --env dev
bunx wrangler secret put AUTUMN_WEBHOOK_SECRET --env dev
```

3. Set `BILLING` to `"true"` in the `vars` of that copy in `apps/web/wrangler.jsonc`, and deploy. Without both secrets the price shows and new accounts stay offline, but nobody can pay, and accounts that already have projects stay live. Pay with Stripe's test card, `4242 4242 4242 4242`.

To charge for real, connect Stripe under **Deploy to Production** in Autumn, run the same `push` with `--prod` added, and repeat steps 2 and 3 for `production` with a key that starts with `am_sk_live_`. Accounts that already have projects stay live for 7 days from their next visit to the dashboard after that. To give someone the plan for free, attach it to them in Autumn.

With billing on, the site also has `/privacy`, `/terms` and `/refunds`. They speak for Cupola's hosted copy. Before you charge anyone, rewrite them in `apps/web/app`, and put your own name and address in `apps/web/lib/site.ts`.

## 6. Email

Skip this if nobody should get email: leave `MAIL_FROM` out of `vars` in `apps/edge/wrangler.jsonc`. Otherwise owners hear when a service goes down or comes back, and about their account, plan and domains.

Emails go through Cloudflare's [Email Service](https://developers.cloudflare.com/email-service/). To reach anyone but your own verified addresses, the account needs the Workers Paid plan.

1. In the Cloudflare dashboard, open **Compute → Email Service → Email Sending**, press **Onboard Domain** and choose `vane.example.com`. A subdomain keeps the strict DMARC record it adds away from the rest of your mail.
2. Set `MAIL_FROM` to an address on it, and the same one in `allowed_sender_addresses`. Replies go to `MAIL_REPLY_TO`, which has to be a mailbox you read.

What cannot be sent is tried again for a day, and the reason is in the logs of the edge worker.

## 7. Deploy

```sh
(cd apps/edge && bun run deploy)
(cd apps/web && bun run deploy)
```

Use `bun run deploy:dev` for the dev copy.

To deploy production from GitHub on every push to `main`, add the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, then set the repository variable `DEPLOY` to `true`. That token needs to edit Workers and D1; it is not the one from step 4.

## 8. Search

The site's address in search results, link previews, `sitemap.xml` and `llms.txt` is `BETTER_AUTH_URL`. Only a copy with `SEARCHABLE` set to `true` may be indexed, which is `production`.

1. In [Google Search Console](https://search.google.com/search-console), add the address as a URL prefix property and choose the HTML tag. Put its `content` in `GOOGLE_SITE_VERIFICATION`, under `env.production` in `apps/web/wrangler.jsonc`.
2. Deploy, press **Verify**, then submit `sitemap.xml` under **Sitemaps**.

When a site that is already in search moves to its own domain, add the new address as its own property with its own tag, redirect every page of the old address to the new one with a 301, and use **Settings → Change of address** on the old property. Keep the redirect for at least 180 days.

## Limits

- The Workers free plan allows 50 outgoing requests per run, so about 20 services once retries and alerts are counted. Use the paid plan for more.
- Checks run six at a time, which is how many connections a worker may have waiting. A round of a few hundred healthy services fits in its minute. If a round runs over, the next one waits, so services are checked less often. Past that point, split rounds across workers with a queue.
- Each check writes one row. D1's free plan allows 100,000 a day, or about 65 services.
