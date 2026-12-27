# AWS Amplify hosting

Status: the build is ready. Nothing is deployed, and the live site and database are unchanged.

## Website

- `amplify.jsonc` holds the Amplify Gen 3 app settings; `scripts/amplify-build.sh` does the install and build.
- The site runs as a Node server (`NITRO_PRESET=node-server`). Lovable builds do not set that variable and still target Cloudflare.
- Deploy a test copy with `aws amplifygen3 deploy --region eu-west-1`, and production with `-e production`.

## Server settings to enter in Amplify

Set each with `aws amplifygen3 var set <NAME> --secret`. Never commit the values.

- Database (required; the home page fails without them): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Sessions and jobs: `GUIDE_SESSION_SECRET`, `CRON_SECRET`, `GATEWAY_SECRET_ENC_KEY`
- Push: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- Other providers: see section 7 of `independent-migration-audit.md`

The browser's `VITE_SUPABASE_*` values are fixed at build time from `.env`, so moving the database means changing them and rebuilding.

## Database

Amplify's own Postgres backend is not a drop-in replacement. It has no file storage, `pg_cron` or scheduled jobs, and cannot import existing user passwords. The app relies on Supabase Auth, Storage, PostgREST, `pg_cron`, `pgmq`, `pg_net` and Vault. The database therefore has to go to a Supabase-compatible backend, or the app has to be rewritten.

The source is a Lovable Cloud database. Its owner exports it in Lovable: More > Database > Manage > Settings > Export data. Files are downloaded separately under More > Storage.

## Still tied to Lovable

These stop working away from Lovable until replaced: email sending, Stripe payments, the AI writers and Firecrawl. The logo and social images under `/__l5e/assets-v1/` are now copied into `public/`.
