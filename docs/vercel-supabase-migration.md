# Moving TukTuk24 off Lovable to Vercel + your own Supabase

This guide replaces the Hostinger plan in `independent-migration-audit.md`. That audit is still the reference for what exists (70 tables, 44 storage objects, cron jobs, secrets).

## 1. What the code now does (done in this branch)

| Area | Before (Lovable) | Now |
| --- | --- | --- |
| Build / hosting | `@lovable.dev/vite-tanstack-config` → Cloudflare Workers | Plain Vite + TanStack Start + Nitro `vercel` preset (`NITRO_PRESET=node-server` for a VPS) |
| Dependencies | `bun.lock` resolved from Lovable's private npm mirror | Lock regenerated from public npm |
| Stripe | Lovable connector gateway + `LOVABLE_API_KEY` | `api.stripe.com` with your own `sk_…` keys. The webhook route is unchanged (standard Stripe signatures) |
| AI (blog writer, tour builder, lead research) | Lovable AI gateway | Vercel AI Gateway (`AI_GATEWAY_API_KEY`, optional `AI_MODEL`) via `src/lib/ai-gateway.server.ts` |
| Firecrawl | Lovable connector gateway | `api.firecrawl.dev/v2` with your own `FIRECRAWL_API_KEY` |
| App emails | Lovable email API | Resend (`RESEND_API_KEY`, `EMAIL_FROM`) via `src/lib/email/provider.server.ts`. The queue, retries, dead-letter queue, TTLs and suppression list are unchanged |
| Cron routes | POST only, pg_cron pointed at `*.lovable.app` | GET + POST and `Bearer $CRON_SECRET` accepted. Jobs are re-pointed by `supabase/post-restore/01-scheduled-jobs.sql` |
| Brand images (`/__l5e/assets-v1/*`) | Served by Lovable | Proxied to `LEGACY_ASSET_ORIGIN` (your `.lovable.app` site) until copied into `public/` |
| MCP server (`/mcp`) | `@lovable.dev/mcp-js` | Unchanged. It is a standalone library and validates tokens against your Supabase project's auth |

Not changed yet, and still needed later:
- **Auth emails** (sign-up, password reset): configure Supabase → Authentication → SMTP with Resend's SMTP credentials. The old `/lovable/email/auth/*` routes are unused after the move.
- **Bounce/complaint suppression webhook** (`/lovable/email/suppression`) is Lovable-specific. It can be replaced with a Resend webhook later.
- **Brand images:** download the 6 files listed in `src/assets/*.asset.json`, put them in `public/`, and update the URLs. Then the proxy can go.

## 2. Owner steps in Lovable

1. **Database export:** More → Database → Manage → Settings → **Export data** → Database. This exports the schema, data and auth users with password hashes. Limit: once per 24 h.
2. **Storage:** More → Storage → `media` bucket → download all files (44 objects).
3. **Secrets:** Lovable does not reveal them. Collect fresh keys from each provider: Stripe, Mollie, PayPal, Google Places, Firecrawl, WhatsApp.

Hand these files over privately. **Never commit them.** `migration-data/` is git-ignored for this purpose.

## 3. New Supabase project

1. supabase.com → New project (name `lisbon-luxe-tours`, region Paris `eu-west-3` or close to Lisbon). Keep the DB password safe.
2. Restore the export into it. Then fill in and run `supabase/post-restore/01-scheduled-jobs.sql`.
3. Upload the storage files into a **public** bucket named `media`, keeping the same paths.
4. Media URLs stored in tables still point at `https://jysalqkosbekevqnyviq.supabase.co/storage/...`. Rewrite them to the new project ref with SQL `replace()` on the affected columns.
5. Authentication → URL configuration: set the Site URL and redirect URLs to the Vercel/production domain.

## 4. Vercel

1. Import / link the GitHub repo `shaa2020/lisbon-luxe-tours` (framework preset: Other; `vercel.json` sets the build).
2. Add every variable from `.env.example` (Preview = test keys, Production = live keys).
3. Deploy a preview and test it: browse tours, admin login, a Stripe **test** checkout, a test email.
4. Stripe dashboard → Webhooks → endpoint `https://<domain>/api/public/payments/webhook?env=live` (and `?env=sandbox` for test mode). Copy the signing secrets into `PAYMENTS_*_WEBHOOK_SECRET`.
5. Only then move the domain `tuktuk24lisbon.com` to Vercel. Leave `notify.tuktuk24lisbon.com` alone until the Resend domain is verified.

## 5. Cut-over warning

Bookings made on the old site after the export are **not** in the new database. Do the final export and DNS switch in a quiet window, or re-export right before switching.
