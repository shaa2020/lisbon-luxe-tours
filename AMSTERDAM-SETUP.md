# Amsterdam Private Tours — go-live guide

This branch is the **Amsterdam edition** of the Lisbon website, rebuilt for **private day tours
by car**: one price per group of up to 6 guests. It has the same booking engine, admin panel,
payments, driver app and e-mails as the Lisbon site.

> Do **not** merge this branch into the Lisbon `main` branch: that would turn the Lisbon site into
> the Amsterdam site. It belongs in its own project.

---

## What is already done

| Area | Status |
|---|---|
| Business name, domain, city, timezone, phone, address, legal line, max group size | One file: `src/config/site.ts` |
| Group pricing | Tours are priced per group (1–6 guests) by default; tick "per person" on a tour in Admin → Tours to change one |
| SEO: titles, canonical URLs, schema.org, sitemap, robots.txt, hreflang | Built from `SITE_DOMAIN` |
| Landing pages | `/amsterdam-private-tours`, `/zaanse-schans-private-tours`, `/volendam-marken-private-tours`, `/keukenhof-tulip-tours`, `/amsterdam-cruise-port-tours` |
| Travel guide section | `/amsterdam-guide` |
| Home, About, Tours, FAQ, Contact, Pricing guide, Terms, Privacy | Amsterdam copy, Dutch law, Dutch record retention |
| Hotel pick-up search | Limited to central Amsterdam (inside the A10 ring) |
| Cruise arrivals (admin) | Amsterdam port source |
| Invoices | "AMSTERDAM" header, Dutch VAT (BTW) wording |
| AI blog writer, AI tour builder, web research | Amsterdam prompts and categories |
| Starter content | `supabase/seed/amsterdam-seed.sql`: 9 group-priced tours (8 day tours + Schiphol transfer), 3 meeting points, FAQs, custom-tour options, destinations, travel-guide categories, AI knowledge |
| Social sharing image | `public/social-banner.jpg` |
| Languages | English live; Dutch and German ready to switch on (step 7) |

---

## Before you start: things only you can confirm

1. **Permission to operate.** Amsterdam is strict about motorised vehicles in the centre and
   about paid passenger transport. Driving guests for money in a car or van needs a taxi/passenger
   transport licence (Kiwa register, chauffeur's card, blue plates) or a licensed partner. Check
   that each pickup point in the seed is a legal place to stop.
2. **Business registration.** You need a KvK number and a BTW (VAT) number. Ask an accountant
   which VAT rate applies to your tours. The invoice text says prices include Dutch VAT and has
   no rate breakdown.
3. **Prices.** The seed prices (€85–€520 per group) are starting suggestions. Review them all.

---

## Step 1 — Fill in your details (2 minutes)

Open `src/config/site.ts` and change the lines marked `TODO`:

```ts
export const SITE_DOMAIN = "your-domain.com"; // your domain, no https://, no www
export const BRAND_NAME = "Amsterdam Private Tours"; // your business name
export const CONTACT_PHONE = "+31 20 000 0000";
export const WHATSAPP_PHONE = "+31200000000";
export const ADDRESS_LINE1 = "Prins Hendrikkade 1";
export const ADDRESS_LINE2 = "1012 JD Amsterdam, Netherlands";
export const LEGAL_LINE = "KvK 00000000 · BTW NL000000000B01";
```

Everything else (links, e-mails, SEO, robots.txt, sitemap) follows automatically. Also replace
"Amsterdam Private Tours" in `public/llms.txt`, `public/manifest*.json` and
`supabase/seed/amsterdam-seed.sql` (static files that can't read the config).

## Step 2 — Create the Amsterdam project in Lovable

The site runs on Lovable (Lovable Cloud gives it its database, logins, file storage, payments
and e-mail). The Amsterdam site needs its **own** project, so its bookings and customers stay
separate from Lisbon's.

1. In Lovable, open the Lisbon project and choose **Remix** (project settings). This makes a copy
   with its own, empty backend.
2. In the new project, connect GitHub (**GitHub → Connect**) so it gets its own repository.
3. Replace that new repository's code with this branch. The new repository only holds the
   remix copy of Lisbon, so overwriting it loses nothing. Either ask Claude Code to do it once
   the repository exists, or run:
   ```bash
   git clone <new-repo-url> amsterdam && cd amsterdam
   git fetch https://github.com/shaa2020/lisbon-luxe-tours.git claude/upbeat-dirac-tas0bl
   git reset --hard FETCH_HEAD
   git push --force
   ```
   Lovable picks up the push and rebuilds.

## Step 3 — Load the Amsterdam starter content

Once the new project's database exists, run `supabase/seed/amsterdam-seed.sql` **once**. Either
ask the Lovable chat *"Run the SQL in supabase/seed/amsterdam-seed.sql on the database"*, or
paste it into **Cloud → Database → SQL editor**.

The script refuses to run on a database that already has bookings, so it can't overwrite live
data.

## Step 4 — Admin account

The old migrations create the same admin login as Lisbon, with the password that is stored in
the repository. **This repository is public**, so:

1. Sign in at `/admin/login` with that account, or use **Forgot password**.
2. Change the password straight away, and add your Amsterdam team under **Admin → Team**.
3. Do the same on the **Lisbon** site: that password has been visible on GitHub.

## Step 5 — Settings, photos and payments (Admin panel)

- **Admin → Settings**: contact e-mail, phone, WhatsApp, Google review link, owner notification
  e-mail (it still points at the Lisbon inbox), footer legal line, hotel pick-up fee (seeded at
  €25), and the **hero slides and photos**. The site ships with no photos: upload Amsterdam photos
  for the hero, the About page and each tour (**Admin → Tours**).
- **Admin → Meetup points**: check the three meeting points.
- **Payments**: connect Stripe (or PayPal / Mollie) for the Amsterdam business. Mollie is the
  most common choice in the Netherlands (iDEAL).
- **Cloud → Emails**: set up the sending domain `notify.<your domain>`.
- **Admin → API**: create an API key if you want TeamInbox to show Amsterdam bookings (step 8).

## Step 6 — Connect your domain

In Lovable: **Project settings → Domains → Connect domain**. Enter the same domain you put in
`SITE_DOMAIN`, add both the bare domain and `www`, and set the DNS records Lovable shows you at
your registrar. Then check:

- `https://<your domain>/robots.txt` shows your domain in the Sitemap line
- `https://<your domain>/sitemap.xml` lists the Amsterdam pages
- Submit the sitemap in Google Search Console.

## Step 7 — Turn on Dutch and German (optional, recommended)

The translation scripts use Lovable's AI key, which only exists inside Lovable. Ask the Lovable
chat:

> Run `node scripts/i18n-extract.mjs > /tmp/strings.json`, then `node scripts/i18n-translate.mjs nl`
> and `node scripts/i18n-translate.mjs de`, then `node scripts/i18n-content.mjs nl` and
> `node scripts/i18n-content.mjs de`. Then in `src/lib/i18n/core.ts` set
> `export const LOCALES: readonly Locale[] = ["en", "nl", "de"];`

That adds `/nl` and `/de` versions of every page, the language switcher, and hreflang tags.
Until then the site is English only and the switcher stays hidden.

## Step 8 — TeamInbox (optional)

To handle Amsterdam WhatsApp, Instagram and e-mail in TeamInbox, and see Amsterdam bookings
there, follow `docs/guides/amsterdam-workspace.md` in the `tuktuk-connect-hub` repository.

---

## Final check before announcing

- [ ] Book a test tour end to end (payment, confirmation e-mail, booking in Admin → Bookings)
- [ ] Hotel pick-up search finds an Amsterdam hotel
- [ ] WhatsApp button opens your number
- [ ] Footer shows your KvK/BTW
- [ ] Every tour has a photo and a price you agree with
- [ ] Old Lisbon admin password changed on both sites
