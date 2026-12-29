# Vane

Minimal status pages on Cloudflare. `README.md` has the layout and the commands.

## Rules

- Keep it bare. Vane is a landing page, sign-in, a dashboard, a 404 and public status pages. Do not add features nobody asked for.
- Status is direction as well as colour: up, leaning, flat. The marks and tokens live in `packages/ui/src/styles/tokens.css`, which the website imports and `apps/edge` compiles in. Change them there, never in one app.
- Status is weather too: a clear sky, haze, a storm, and overcast for nothing to report. `packages/ui/src/styles/status.css` lays out the status page for `apps/edge` and for the example on the landing page. A picture or font that the styles name must be in `packages/ui/src/assets` and listed in `file` in `apps/edge/src/lib.rs`, which serves it from `/_vane/`.
- A status page can wear a design: one stylesheet in `packages/ui/src/styles/designs` that only sets tokens and names no pictures. A page with none wears the first, Meridian. `DESIGNS` in `packages/db`, the list in `apps/edge/src/design.rs` and the imports in `packages/ui/src/styles/designs.css` name the same files. Change all three.
- A project's Design page shows its status page as a picture, so a design can be tried before it is public: `apps/web/components/preview.tsx`, laid out by `.pv` in `apps/web/app/globals.css`. It redraws what `status_page` in `apps/edge/src/page.rs` writes and `status.css` lays out, and `headline` is in both `page.rs` and `apps/web/lib/status.ts`. Change both.
- Public pages ship no JavaScript and escape everything that came from a user.
- `/api/v2/summary.json` and `status.json` follow the format of Statuspage: `apps/edge/src/json.rs`. Never leave a field out, and say the same as the page. `page.updated_at` is the last check, never now.
- Only the dashboard writes `logos`, and only a picture that `pictureType` accepts. `apps/edge` serves it as it is stored.
- Only the cron round in `apps/edge` writes `days`, `incidents` and `services.status`. The dashboard sets `services.override` and writes `notices`.
- `projects.alert_url` is a key to someone's channel. Never log it, show it whole or send it to the browser. The shape of an alert is in both `apps/edge/src/alert.rs` and `apps/web/lib/alerts.ts`. Change both.
- Emails are written down in `mails` and sent through Resend by the cron round, in one request. `apps/edge/src/mail.rs` has what they say and how they look; `Mail` is in both it and `apps/web/lib/mail.ts`. Change both. An email carries news its owner has to act on or would miss, never marketing. No text lies on a picture: Gmail repaints the text in the dark, but not the picture. Look at them all with `MAILS=<directory> cargo test every_mail`, light, dark and at 375 px.
- Every dashboard query and action filters by the signed-in user. Actions go through `ownProject`.
- Billing is on where `BILLING` is `"true"` in `apps/web/wrangler.jsonc`. Autumn knows who has paid; only `apps/web/lib/billing.ts` writes `plans`, and `apps/edge` only reads it. The price and limits are in `apps/web/lib/plan.ts`.
- The browser keeps a dashboard page for 30 seconds. An action that changes something calls `revalidatePath`, also before a `redirect`. Links between dashboard pages are `PageLink`, and every page has a `loading.tsx`.
- Each trip to the database is time the person waits. Put what a page reads in one `batch`.
- Connecting a domain beyond the plan buys it. Removing it keeps what was paid for, so another can take its place; the payment ends with **Stop paying**, or when the project is deleted. If fewer are paid for than are connected, the newest go offline and stay in `domains`. That rule is `COVERED` in both `apps/edge/src/store.rs` and `apps/web/lib/db.ts`. Change both.
- `HISTORY_DAYS` and the rule for a day's status exist in both `packages/db`/`packages/ui` and `apps/edge/src/model.rs`. Change both.
- Timestamps in our own tables are Unix seconds; `days.day` is days since the epoch, in UTC.

## Interface

From [How to unslop your UI](https://x.com/gkurttech/status/2136014514784989589). Check every screen you touch against these. The landing page stays as it is.

1. No coloured left borders.
2. Delete text that repeats the label, the button or the heading next to it.
3. Never open a dialog from a dialog.
4. Write plain copy: name the thing, not the feeling. No slogans, no jokes on buttons.
5. When a screen is done, look at it again and delete more: greetings, counters, filters and columns nobody acts on.
6. Badges are for exceptions. What is up says so quietly; what is not is the loudest thing in its row.
7. Nothing moves when a picture, a font or a pointer arrives. Give pictures their size.
8. When a row leads somewhere, the whole row is the target.
9. Before you design a flow, look at how real products do it.
10. If something has to load, show one skeleton in the shape of what is coming.

## Testing

- `bun run test` at the root runs the Bun and Cargo tests.
- `apps/edge` needs `worker-build` and the `wasm32-unknown-unknown` target.
- Cron does not fire locally. Request `/__scheduled?cron=*+*+*+*+*` on port 8787.

## Verify locally before you push

This repository is public, so GitHub's standard runners are free here. The time
is still shared, and a red run that a local check would have caught helps nobody.

- Before every push, run `bun run verify`: all that CI
  runs. The pre-push hook runs the same without the build. CI is the last check, not the first one.
- Never skip the hooks (`--no-verify`, `LEFTHOOK=0`). If a check cannot run on
  your machine, say in the pull request which one and why.
- Collect changes and push once. Do not push to see whether CI passes.
- When a run fails, read its log and reproduce the failure locally before you
  push again. Do not just start it again.
- Do not add temporary workflows, or workflows that run on every push to a work
  branch. Ask the owner before you add a job on macOS or Windows, or start a run
  that takes more than about 10 minutes, and say what it costs.
- The build of `apps/edge` needs `cargo install worker-build@0.9.0 --locked`.
- Every push to `main` deploys, the database migrations included.
