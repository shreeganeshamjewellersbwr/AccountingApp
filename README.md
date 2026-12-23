# Shree Ganesham Jewellers · Jewellery Accounting

Stock, billing, barcode and reports app for a silver jewellery shop. Built from
the shop's requirements document (SPEC.md), which sets the fields, formulas and
screens. Bills are kachcha estimates (no GST).

**Language.** English is the default. Each user can switch the app screens to Hindi
(English / हिन्दी toggle in the sidebar or *Settings → My language*); the choice is
saved on their account. Bills, WhatsApp text and labels follow a separate shop-wide
*Settings → Print language* (default English). Preset categories are stored in
English and shown in Hindi to Hindi users; search finds them in either language.

| Tab | What it does |
| --- | --- |
| **Billing** (बिलिंग) | Auto bill number, customer name, optional mobile. Product lines with type (92.5, Gifting, Jhewar, MRP, Gold), product, qty, weight per piece (g), rate ₹/g, labour per piece and discount: **amount = qty × (weight × rate + labour) − discount**. Each type has its own product list, and new products can be added from the bill. Payment by cash / UPI / bank; anything unpaid is balance due. Cancel (owner). Bill printing is not built yet. |
| **Goods** (माल) | Add an item with photo, weights, purity, labour and purchase data. Shows the live sale price, cost and profit. Includes lot entry ("Save & next"), copy, edit and filters. **Add many from Excel**: pick a segment and download its own template (only that segment's columns; Item and Purity are dropdowns; no supplier, date, bill no or purchase rates), fill it in Excel and choose it; the sheet name tells the app the segment. **Purchase details** (owner, on the Stock page): Download Excel lists the in-stock tags missing a purchase cost or supplier; fill the yellow columns (supplier, date, bill no, rates), upload it, and they are saved. |
| **Barcode** (बारकोड) | Label studio (folding tag 91×15, thermal 50×25, A4 3×8 sheet; Code128 or QR), print page, camera/scanner lookup. A segment can be set in Settings to print its tags without a barcode. Folding tags print straight to the shop's label printer through the SGJ Tag Printer helper (below). |
| **Reports** (रिपोर्ट) | Today (sales, money received, balance due, purchases, sales by type), sales and purchases by day, stock by category, balance-due ledger with payments, supplier purchases (owner), stock silver rate, CSV export |
| **Expenses** (खर्च) | Owner only: daily shop spending (chai, auto, juice… or any own word), cash or UPI, by day, with month totals by kind and by day. Not part of the sales reports. |

Roles: **owner** sees everything; **staff** never receive purchase price, cost or
profit, because the server strips those fields before they reach the page.

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · Tailwind CSS 4 ·
Drizzle ORM · Neon Postgres · PIN login with a signed cookie (jose) · zod.
Local development runs on embedded Postgres (PGlite), so no database setup is needed.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
```

With no `DATABASE_URL`, data lives in `~/.sgj-accounting/pglite` (outside the project, so
the dev server does not reload pages on every write; override with `PGLITE_DIR`) and the schema is applied
automatically. Log in as **Owner** with PIN **1234**, which is the development default.
To start fresh, delete `~/.sgj-accounting`.

```bash
npm test             # price/bill formula tests (incl. the SPEC worked example)
npm run typecheck
npm run lint
```

## Deploy (GitHub → Vercel → Neon)

1. **Push this folder** to `github.com/shreeganeshamjewellersbwr/AccountingApp`.
2. **Vercel → Add New → Project**, then import the repo. The framework is detected as Next.js; keep the defaults.
3. **Database:** in the Vercel project, open *Storage → Create → Neon (Postgres)*
   and connect it to the project. This sets `DATABASE_URL` and
   `DATABASE_URL_UNPOOLED` for you.
4. **Environment variables** (*Settings → Environment Variables*):
   - `SESSION_SECRET`: a random string of at least 32 characters. Generate one with
     `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
   - `OWNER_PIN`: the first owner PIN (exactly 4 digits). It is used only while the database has no users.
   - `BLOB_READ_WRITE_TOKEN`: *optional*. Create a Blob store under *Storage* to keep
     item photos there; without it, photos are stored in Postgres.
5. **Deploy.** The build runs `scripts/migrate.mjs` first, which creates or updates
   the tables, and then `next build`.
6. Open the site, log in as **Owner** with `OWNER_PIN`, then:
   - fill shop details in **Settings**;
   - change your PIN;
   - add staff users.

> Preview deployments run migrations too. Turn on *preview branches* in the Neon
> integration so each preview gets its own copy of the database. Otherwise
> previews share, and can migrate, the production database.

## Decisions to confirm with the shop

These were open questions in the shop's notes (CONTEXT.md). Each is a setting, so changing your mind needs no code change:

- **Pricing basis:** *Settings → Pricing method*. The default is **fine weight**
  (net × purity × rate), which matches the SPEC formula. The alternative is net weight.
- **Bill paper:** 58 mm (default), 80 mm or A5/A4. The paper can also be switched on each bill.
- **Label size:** jewellery tag, 50×25 thermal label or A4 sticker sheet.
- **Print language:** English (default) or Hindi for bills and labels.

## Project layout

```
src/
  app/(app)/        billing · goods · barcode · reports · settings (the 4 tabs + settings)
  app/actions/      server actions (all writes; validated with zod, role-checked)
  app/api/          item search, photos, CSV export
  app/print/labels  label print page (outside the app shell)
  lib/tag-printer   folding tag → printer code (TSPL), sent to the helper
public/downloads    SGJ Tag Printer setup (served at /bat_file)
  db/               schema + connection (Neon in production, PGlite locally)
  lib/billing.ts    bill line and bill total formulas (unit-tested)
  lib/calc.ts       stock item price and weight formulas (unit-tested)
  lib/products.ts   bill types' starting product lists
  lib/i18n.ts       English/Hindi: UI strings are inline pairs, t("English", "हिन्दी")
  server/           data access, auth, reports
drizzle/            SQL migrations (generate with `npm run db:generate`)
```

Changing the schema: edit `src/db/schema.ts`, run `npm run db:generate`, commit the
new file in `drizzle/`. It is applied on the next deploy, or locally on next start.

## SGJ Tag Printer (shop PC)

Folding tags go straight to the label printer (TSPL, 203 dpi) without the print window. The app
draws each tag, turns it into the printer's code with the settings approved on paper (darkness 8,
speed 3) and sends it to a small helper on the computer the printer is plugged into, at
`http://127.0.0.1:17777`. The helper only listens on that computer and only takes jobs from the
app's own addresses.

- **Set up a computer:** log in, open `/bat_file` (or the link on the tag print page), run the
  downloaded `SGJ-Tag-Printer-Setup.bat` (Windows may warn: More info → Run anyway). It finds the
  label printer (or asks which one), installs the helper to `%LOCALAPPDATA%\SGJ-Tag-Printer`,
  starts it with Windows (hidden) and can measure the tag roll. No Node.js needed (PowerShell).
  Run it again to update or change the printer; `SGJ-Tag-Printer-Setup.bat uninstall` removes it.
- Source: `public/downloads/SGJ-Tag-Printer-Setup.bat` (setup and helper in one file; kept CRLF).
- The first time, Chrome asks to let the site reach this computer: Allow.
- **Calibrate** on the print page makes the printer measure the tag and gap again (after a new roll).
- Without the helper, **Print window** still prints through the browser.
