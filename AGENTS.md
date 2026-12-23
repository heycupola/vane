# Vane

Minimal status pages on Cloudflare. `README.md` has the layout and the commands.

## Rules

- Keep it bare. Vane is a landing page, sign-in, a dashboard, a 404 and public status pages. Do not add features nobody asked for.
- Status is direction as well as colour: up, leaning, flat. The marks and tokens live in `packages/ui/src/styles/tokens.css`, which the website imports and `apps/edge` compiles in. Change them there, never in one app.
- Status is weather too: a clear sky, haze, a storm, and overcast for nothing to report. `packages/ui/src/styles/status.css` lays out the status page for `apps/edge` and for the example on the landing page. A picture or font that the styles name must be in `packages/ui/src/assets` and listed in `file` in `apps/edge/src/lib.rs`, which serves it from `/_vane/`.
- Public pages ship no JavaScript and escape everything that came from a user.
- Only the cron round in `apps/edge` writes `days`, `incidents` and `services.status`. The dashboard sets `services.override`.
- Every dashboard query and action filters by the signed-in user. Actions go through `ownProject`.
- Billing is on where `BILLING` is `"true"` in `apps/web/wrangler.jsonc`. Autumn knows who has paid; only `apps/web/lib/billing.ts` writes `plans`, and `apps/edge` only reads it. The price and limits are in `apps/web/lib/plan.ts`.
- `HISTORY_DAYS` and the rule for a day's status exist in both `packages/db`/`packages/ui` and `apps/edge/src/model.rs`. Change both.
- Timestamps in our own tables are Unix seconds; `days.day` is days since the epoch, in UTC.

## Testing

- `bun run test` at the root runs the Bun and Cargo tests.
- `apps/edge` needs `worker-build` and the `wasm32-unknown-unknown` target.
- Cron does not fire locally. Request `/__scheduled?cron=*+*+*+*+*` on port 8787.
