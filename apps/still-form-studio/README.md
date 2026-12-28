# Still Form Studio — storefront (Phase 2 scaffold)

Next.js (App Router) + TypeScript + PostgreSQL via Prisma. Print-on-demand
clothing & lifestyle for the Indian market. Provider integrations
(Razorpay, Qikink) are implemented as fail-closed adapters — they do nothing
live until real credentials exist. **Nothing here simulates a payment or a
print order.**

> The legacy NearBuy static fragment at the repository root (`index.html`,
> `site.*`, `home.*`, …) is archived reference material only. This app is the
> active codebase; see `/PHASE1-STILL-FORM-AUDIT.md` at the repo root.

## Design system (Phase 2 UI)

Premium minimalist editorial system in `src/app/globals.css` — the single
source every page shares. Tokens: warm ivory `#FAF7F1`, beige `#ECE5D8`,
charcoal `#262320`, ink `#171512`, muted bronze accent used sparingly.
Typography: Fraunces (display serif) + Inter (text), self-hosted via
Fontsource. 4px spacing scale, 1280px container, product imagery at 4:5,
breakpoints at 1080px / 760px / 520px. Motion is limited to slow fades,
nav underline grows and a subtle card settle — all off under
`prefers-reduced-motion`. Components: `Header` (announcement bar, category
nav, mobile menu), `Footer` (brand statement, shop/help/studio columns,
newsletter), `ProductCard`, `CategoryPage`, `RevealObserver`.

**Pages:** Home · Shop All (`/shop`) · Men · Women · Kids · Accessories ·
Home & Living · Drinkware · Stationery · Pet Collection · Product Details
(`/shop/[slug]`) · Search (`/search?q=`) · Cart · Checkout · My Account
(`/account`) · Order Tracking (`/track` → `/orders/[code]`) · About ·
Contact · FAQ · Shipping / Returns / Privacy / Terms (`/policies/*`).
All return 200 in the production build; category/sample products are
clearly labelled until the real CSV is imported.

## Status (honest)

| Area | State |
|---|---|
| Storefront (home/shop/PDP) | DB-only & PUBLISHED-only (Phase 4): full 17-section homepage, filterable/sortable/paginated Shop, cards with real badges/swatches. No DB -> honest 'being prepared' state, zero placeholder products |
| Product pages (Phase 5) | Gallery+thumbnails with variant-image switching, data-driven variant engine (colour/size/capacity/compatibility/dimensions/material - only real DB combinations selectable, unavailable disabled), live variant pricing, Add to Bag/Buy Now, specs, size guide, related + recently viewed |
| Cart & checkout (Phase 6) | Professional bag (images, variant switching, qty, coupon, free-shipping progress) + one-page checkout (customer, Indian address, payment). Server-priced every time; shipping/GST/COD env-configurable (`store-config.ts`); Razorpay via hosted modal + signature verification; COD only when enabled + Qikink fulfilment configured + PIN/total eligible. Fails closed (503, no order) until DB + a payment method are live — nothing is faked |
| Admin dashboard (Phase 9) | `/admin` panel: real-DB statistics (IST today/month, paid revenue, pending payments, published/draft, recent orders, best sellers), product management (CRUD, variants/SKUs, Qikink codes, images, publish/archive), categories & subcategories, order ops (search/filter, status rules, Qikink tracking, private notes, cancel/refund tracking), customer directory, CSV import (dry-run/apply) + export, audit log. ADMIN + STAFF env roles, scrypt/plaintext passwords, login rate limiting (5 -> 15 min lockout), HttpOnly sessions, same-origin write checks. No DB -> honest unavailable states, never fake figures |
| Cart | Working — guest cookie cart, always repriced on the server (`src/lib/cart.ts`) |
| Checkout / orders | Code complete; needs PostgreSQL (`DATABASE_URL`) + imported catalogue. Refuses with 503 otherwise — no fake orders |
| Account / tracking | Guest lookup by order code + email (works once DB exists); full accounts are Phase 3 |
| Contact / newsletter | Validated intake via `/api/contact`; stores to DB when configured, honest 503 otherwise |
| Admin | Single-admin env-password login (`ADMIN_EMAIL`/`ADMIN_PASSWORD`), order list. Full user auth is Phase 3 |
| Razorpay | Adapter + signature verification (unit-tested); network calls fail closed until test keys exist |
| Qikink POD | Payload builder keyed by preserved `supplierSku` (unit-tested); endpoint contract to confirm against Qikink docs once the account exists |
| Catalogue import | CSV importer ready (`npm run catalogue:import`) — awaiting your spreadsheet |

## Master catalogue — 151 products (Phase 3)

The owner's uploaded catalogue is transcribed verbatim in
`src/lib/master-catalogue.ts`: **151 products · 10 main categories ·
25 subcategories · 79 with a supplied Qikink code · 72 without** (kept
null — never invented). Schema (`prisma/schema.prisma`) now models
Category/Subcategory with verbatim names, Product (slug, supplier,
`qikinkProductCode`, `sourceRow`, tags, SEO fields, `status`), variants
(size/colour nullable, variant price nullable, `inventoryQty`,
`availability` defaulting to UNKNOWN), ProductImage, ProductAttribute
(capacity/dimensions/compatibility…), SupplierReference,
SupplierVariantReference, and Collections. Migration:
`prisma/migrations/20261228120000_master_catalogue/` (hand-written —
verify with `prisma migrate diff` on a networked machine).

```bash
npm run catalogue:import-master                                   # dry-run report (151 · 79 · 72)
npm run catalogue:import-master -- --report=imports/report.json   # + JSON error/warning report
npm run catalogue:import-master -- --apply                        # idempotent upsert as DRAFT (needs DATABASE_URL)
npm run catalogue:export                                          # CSV manifest (151 rows)
```

Imported products start **unpublished (DRAFT, isActive=false) with no
variants** — the upload supplied no prices/sizes/colours/images, so none
are invented; variants arrive later via the variant CSV importer.
`/admin/products` shows the expected-vs-database count (must read 151)
once signed in. ⚠️ One supplied-data anomaly is flagged, preserved
verbatim: S.No 151 “Unisex Dog T-Shirts” code arrived as `w` — please
confirm the full code.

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
