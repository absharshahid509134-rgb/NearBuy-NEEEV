# Still Form Studio — storefront (Phase 2 scaffold)

Next.js (App Router) + TypeScript + PostgreSQL via Prisma. Print-on-demand
clothing & lifestyle for the Indian market. Provider integrations
(Razorpay, Qikink) are implemented as fail-closed adapters — they do nothing
live until real credentials exist. **Nothing here simulates a payment or a
print order.**

> The legacy NearBuy static fragment at the repository root (`index.html`,
> `site.*`, `home.*`, …) is archived reference material only. This app is the
> active codebase; see `/PHASE1-STILL-FORM-AUDIT.md` at the repo root.

## Status (honest)

| Area | State |
|---|---|
| Storefront (home/shop/PDP) | Working — shows DB catalogue, or clearly-labelled SAMPLE products until the CSV is imported |
| Cart | Working — guest cookie cart, always repriced on the server (`src/lib/cart.ts`) |
| Checkout / orders | Code complete; needs PostgreSQL (`DATABASE_URL`) + imported catalogue. Refuses with 503 otherwise — no fake orders |
| Admin | Single-admin env-password login (`ADMIN_EMAIL`/`ADMIN_PASSWORD`), order list. Full user auth is Phase 3 |
| Razorpay | Adapter + signature verification (unit-tested); network calls fail closed until test keys exist |
| Qikink POD | Payload builder keyed by preserved `supplierSku` (unit-tested); endpoint contract to confirm against Qikink docs once the account exists |
| Catalogue import | CSV importer ready (`npm run catalogue:import`) — awaiting your spreadsheet |

## Run locally

```bash
cp .env.example .env.local        # fill DATABASE_URL, AUTH_SECRET, ADMIN_*
docker compose up -d              # PostgreSQL 16 on :5433
npm install
npm run db:generate
npm run db:migrate                # creates tables (first run: --name init)
npm run db:seed                   # OPTIONAL sample placeholders (SAMPLE- SKUs)
npm run catalogue:import -- ~/still-form-catalogue.csv          # dry-run
npm run catalogue:import -- ~/still-form-catalogue.csv --apply  # write
npm run dev                       # http://localhost:3000
npm test                          # unit tests (money/cart/providers/csv)
```

Without a database the storefront still renders with sample products and
checkout explains why it is disabled — by design, no mocks are passed off
as real orders.

## Catalogue CSV format (your upload)

Header row, then one row per variant:

```
product_slug,product_name,variant_sku,supplier_sku,size,color,price_inr,compare_at_inr,active
still-form-tee,Still Form Tee,SF-TEE-M,QIK-TEE-240-M,M,White,799,999,1
```

- `supplier_sku` — your print supplier's SKU, preserved **verbatim** (required, unique).
- `variant_sku` — our internal SKU (required, unique).
- `price_inr` — e.g. `799` or `1,299.50`. Prices are stored as integer paise.
- `compare_at_inr` optional; `active` = `0` hides the variant.

## Environment

See `.env.example`. Required for launch: `DATABASE_URL`, `AUTH_SECRET`,
`ADMIN_EMAIL`, `ADMIN_PASSWORD`, then `RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET`
and `QIKINK_API_KEY/SECRET/BASE_URL/WEBHOOK_SECRET` when accounts exist.

## Layout

```
prisma/schema.prisma      Postgres schema (money = paise, supplierSku unique)
scripts/import-catalogue.ts
src/lib/cart.ts           server-side pricing (pure, tested)
src/lib/money.ts          paise <-> INR formatting/parsing (tested)
src/lib/csv.ts            catalogue CSV rules (tested)
src/lib/catalogue.ts      DB catalogue with labelled sample fallback
src/lib/providers/        razorpay.ts · qikink.ts (fail-closed adapters)
src/app/                  storefront · cart · checkout · orders · admin
tests/                    node:test suites run via tsx
```
