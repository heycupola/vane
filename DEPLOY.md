# Deploying Vane

Vane runs on one Cloudflare account. The examples use `vane.example` as the domain; replace it with yours.

## 1. Database

```sh
bunx wrangler login
bunx wrangler d1 create vane
```

Put the `database_id` it prints into all three `wrangler.jsonc` files: `apps/web`, `apps/edge` and `packages/db`. Then create the tables:

```sh
cd packages/db && bun run db:migrate:remote
```

## 2. Domain

Add the domain to Cloudflare and create two proxied DNS records. The address is a placeholder, because the worker answers before it is ever used:

| Type | Name    | Content |
| ---- | ------- | ------- |
| AAAA | `*`     | `100::` |
| AAAA | `cname` | `100::` |

Customers point their domains at `<project id>.vane.example`, which the wildcard covers. `cname` is only the fallback origin.

Point each worker at the domain. In `apps/web/wrangler.jsonc`:

```jsonc
"routes": [{ "pattern": "vane.example", "custom_domain": true }],
"vars": {
  "BETTER_AUTH_URL": "https://vane.example",
  "ROOT_DOMAIN": "vane.example",
},
```

In `apps/edge/wrangler.jsonc`:

```jsonc
// Matches subdomains and customers' own domains. The dashboard's more specific route wins on its own host.
"routes": [{ "pattern": "*/*", "zone_name": "vane.example" }],
"vars": { "ROOT_DOMAIN": "vane.example" },
```

## 3. Sign-in

Create a [GitHub OAuth app](https://github.com/settings/developers) with the callback `https://vane.example/api/auth/callback/github`, then set the secrets:

```sh
cd apps/web
openssl rand -base64 32 | bunx wrangler secret put BETTER_AUTH_SECRET
bunx wrangler secret put GITHUB_CLIENT_ID
bunx wrangler secret put GITHUB_CLIENT_SECRET
```

## 4. Custom domains

Skip this if you only need subdomains. The dashboard says so when it is not set up.

1. In the Cloudflare dashboard, open **SSL/TLS → Custom Hostnames**, enable Cloudflare for SaaS, and set the fallback origin to `cname.vane.example`.
2. Create an API token with **Zone → SSL and Certificates → Edit** on this zone.
3. Set the secrets:

```sh
cd apps/web
bunx wrangler secret put CLOUDFLARE_API_TOKEN
bunx wrangler secret put CLOUDFLARE_ZONE_ID
```

## 5. Deploy

```sh
(cd apps/edge && bun run deploy)
(cd apps/web && bun run deploy)
```

To deploy from GitHub on every push to `main`, add the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, then set the repository variable `DEPLOY` to `true`. That token needs to edit Workers and D1; it is not the one from step 4.

## Limits

- The Workers free plan allows 50 outgoing requests per run, so about 20 services once retries are counted. Use the paid plan for more.
- Checks run six at a time, which is how many connections a worker may have waiting. A round of a few hundred healthy services fits in its minute. If a round runs over, the next one waits, so services are checked less often. Past that point, split rounds across workers with a queue.
- Each check writes one row. D1's free plan allows 100,000 a day, or about 65 services.
