# AWS Amplify hosting

Status: the build is ready. Nothing is deployed, and the live site and database are unchanged.

## Website

- `amplify.jsonc` holds the Amplify Gen 3 app settings; `scripts/amplify-build.sh` does the install and build.
- The site runs as a Node server (`NITRO_PRESET=node-server`). Lovable builds do not set that variable and still target Cloudflare.
- Deploy a test copy with `aws amplifygen3 deploy --region eu-west-1`, and production with `-e production`.

## Server settings to enter in Amplify

Set each with `aws amplifygen3 var set <NAME> --secret`. Keep the default scope (`ALL`): with `--scope BACKEND` the website's server can't read the value. Never commit the values.

- Database (required; the home page fails without them): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Sessions and jobs: `GUIDE_SESSION_SECRET`, `CRON_SECRET`, `GATEWAY_SECRET_ENC_KEY`
- Push: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- Other providers: see section 7 of `independent-migration-audit.md`

The browser's `VITE_SUPABASE_*` values are fixed at build time from `.env`, so moving the database means changing them and rebuilding.

## Database

Amplify's own Postgres backend is not a drop-in replacement. It has no file storage, `pg_cron` or scheduled jobs, and cannot import existing user passwords. The app relies on Supabase Auth, Storage, PostgREST, `pg_cron`, `pgmq`, `pg_net` and Vault. The database therefore has to go to a Supabase-compatible backend, or the app has to be rewritten.

The source is a Lovable Cloud database. Its owner exports it in Lovable: More > Database > Manage > Settings > Export data. Files are downloaded separately under More > Storage.

The export refers to a role only Lovable has (`sandbox_exec`). Remove those statements when restoring, or every `GRANT` next to them is skipped and visitors cannot read any tours. `email_queue_dispatch()`, `email_queue_wake()` and the `cron.job` row call the Lovable site by address: change them before enabling jobs.

## Services

The code uses these when set, and otherwise falls back to Lovable where `LOVABLE_API_KEY` exists:

- Email: `BREVO_API_KEY` with `BREVO_SENDER`, or `RESEND_API_KEY`. Scheduled jobs authenticate with `CRON_SECRET`.
- AI writers and research: `AI_API_KEY` (a free Google Gemini key by default).
- PayPal (the only active payment method): enter the client ID and secret again in the admin panel.
- Stripe (not in use): `STRIPE_LIVE_API_KEY` and `PAYMENTS_LIVE_WEBHOOK_SECRET`.

Firecrawl research still needs Lovable. Password-reset and invite emails are sent by Supabase itself.

## Staff reset and invite emails

With `BREVO_API_KEY` (and `BREVO_SENDER`) or `RESEND_API_KEY` set, password-reset and team-invite emails are sent by the site itself (`src/lib/auth-email.server.ts`), so Supabase needs no SMTP settings. Links point at the live domain or the address in `SITE_URL`. Without an email key the login page says reset emails aren't connected. On Lovable the old route is unchanged.

## Email jobs

`docs/aws-email-jobs.sql` restores the queue triggers (they live on the `pgmq` tables, so a dump of the `public` schema misses them) and keeps all sending off until the vault secret `email_site_url` is set. Run it again after the final data load, then follow the steps at the end of the file to switch emails on.

## Final data load

Keep the new database's `payment_gateway_secrets` rows: the PayPal keys there are encrypted with this site's `GATEWAY_SECRET_ENC_KEY`, and the rows in a Lovable export can't be read here. Re-run `docs/aws-email-jobs.sql` afterwards.
