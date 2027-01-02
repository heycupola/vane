<h1><img src="packages/ui/src/assets/vane.svg" width="28" alt="" /> Vane</h1>

Open source status pages, and nothing else. Add your services, connect your domain, and share one page that shows what is up.

![A Vane status page for Fono, with sample data](.github/assets/status-page.jpg)

- **Automatic checks.** Every URL is checked once a minute. Two failed tries in a row mark it down.
- **Manual override.** Set any service to operational, degraded or down, and clear it when you are done.
- **Your own domain.** Every project gets an address of its own and can have your domains too, with their certificates.
- **90 days of history.** Uptime and incidents come from the checks. There is nothing to write up.
- **Notices.** Tell visitors about planned maintenance or an incident, with a start and an end if you like.
- **Alerts.** A Slack, Discord or other webhook hears when a service changes status.
- **Emails.** The owner hears when a service goes down and when it is back, and about their plan and domains.
- **Feed and badge.** Every page has an Atom feed at `/feed.xml` and a badge for your README at `/badge.svg`.
- **JSON for tools and agents.** Every page has its status at `/api/v2/summary.json`, in the format of Statuspage.
- **Your own look.** A project can show its picture, a line about itself and a link home, and wear one of twenty-one designs.

A weather vane shows its status by where it points: up is up, leaning is degraded, flat is down. The sky behind it says the same thing as weather: clear, haze, storm. The shape carries the meaning, so nobody has to tell colours apart.

## How it works

```text
apps/
  web/     Landing page, sign-in and dashboard (Next.js on Cloudflare Workers)
  edge/    Public status pages and the checks behind them (Rust on Cloudflare Workers)

packages/
  db/      D1 schema, migrations and shared types
  ui/      Colours, fonts, skies, logo and status marks, used by both apps
  typescript-config/
```

Both workers share one D1 database. `edge` runs every minute, checks each service and writes one row per service per day. It serves status pages from Cloudflare's cache as a single HTML file with no JavaScript, and keeps serving the last good copy if the database cannot be reached.

## The status as JSON

`/api/v2/summary.json` and `/api/v2/status.json` are under the address of every status page, on its own domain too. They have the fields that Statuspage serves at the same addresses, so tools that read those can read these:

```sh
curl https://vane.cupo.la/s/<slug>/api/v2/summary.json
```

Sample data:

```json
{
  "page": { "name": "Fono", "url": "https://status.fono.so", "updated_at": "2026-12-23T14:00:00Z" },
  "status": { "indicator": "major", "description": "Some systems are down" },
  "components": [
    { "name": "Calls", "status": "operational" },
    { "name": "Website", "status": "major_outage" }
  ],
  "incidents": [
    { "name": "Website is down", "impact": "major", "started_at": "2026-12-23T13:12:00Z" }
  ],
  "scheduled_maintenances": [],
  "notices": []
}
```

This is shortened: every item also has its id, times and the other fields of that format. `status.json` has only `page` and `status`.

- `page.updated_at` is the time of the last check. If it is more than a few minutes old, the checks have stopped and the rest may be out of date.
- `incidents` has only what is still wrong. A notice written ahead of its start is in `scheduled_maintenances`. Any other is in `notices`, which Statuspage does not have.
- `unknown`, as the indicator or the status of a component, means not checked yet. Statuspage does not have that either.

## Development

You need [Bun](https://bun.sh), [Rust](https://rustup.rs) with the `wasm32-unknown-unknown` target, and `worker-build`:

```sh
rustup target add wasm32-unknown-unknown
cargo install worker-build@0.9.0
```

Then:

```sh
bun install
cp apps/web/.dev.vars.example apps/web/.dev.vars   # fill in the GitHub OAuth app
bun run db:migrate
bun run dev
```

The dashboard runs at `http://localhost:3000`, and status pages at `http://localhost:8787/s/<slug>`. No emails are sent. Cron does not fire locally, so start a round of checks yourself:

```sh
curl "http://localhost:8787/__scheduled?cron=*+*+*+*+*"
```

`bun run lint`, `bun run format:check`, `bun run check-types` and `bun run test` run across the whole repository.

## Deploying

See [DEPLOY.md](DEPLOY.md).

## License

[MIT](LICENSE), by [Cupola](https://github.com/heycupola). [Host Grotesk](packages/ui/src/assets/host-grotesk-LICENSE.txt) and [Azeret Mono](packages/ui/src/assets/azeret-mono-LICENSE.txt) are licensed under the SIL Open Font License.
