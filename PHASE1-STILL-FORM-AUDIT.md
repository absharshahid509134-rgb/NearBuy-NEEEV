# Still Form Studio — Phase 1 Project Audit

**Auditor role:** senior full-stack architect · **Date:** 2026-12-28 (user timezone) ·
**Branch audited:** `arena/7ed92279-nearbuy-neeev` @ `4ca60b4` ("Add files via upload", the only commit) ·
**Method:** every file in the repo was read; the app was actually run (`npm start`, `npm test`,
`npm run build:netlify`, static-server probes with `curl`). Nothing below is claimed working
unless a probe is cited.

> ## ⚠️ Headline finding (read this first)
>
> **This repository does not contain the codebase the brief describes — in either brand.**
>
> * There is **no Still Form Studio code at all**: no Next.js, TypeScript, Prisma, PostgreSQL,
>   Razorpay integration code, Qikink integration, product catalogue, supplier SKUs, or design files.
>   The words "Still Form", "Qikink", "Prisma", "PostgreSQL" and "SKU" appear **zero times** in the repo.
> * There is also **no NearBuy backend**, even though `README.md`, `AUDIT.md` and
>   `IMPLEMENTATION-REPORT.md` describe one in detail (Node + SQLite server, 4 portals, 85 tests).
>   `server/`, `tools/`, `tests/`, `customer/`, `seller/`, `runner/`, `admin/`, `demo/`, `public/`
>   and `data/` **do not exist** in this checkout.
> * What *does* exist is a **13-file static homepage fragment for a different brand (NearBuy)**:
>   `index.html`, `site.css`, `site.js`, plus an orphaned second homepage system (`home.css`/`home.js`)
>   that nothing references.
>
> Most likely cause: a partial GitHub web upload ("Add files via upload", 1 commit) that captured only
> top-level files. **Phase 2 cannot start correctly until the decision in §10 is made** (restore the
> missing files vs. greenfield Still Form Studio on the requested Next.js/Postgres/Prisma stack).
> No catalogue, SKUs, credentials or DB dumps were found anywhere in the repo/history to preserve —
> contrary to the brief's assumption that they were provided.

---

## 1. Inventory — what is actually in the repo

| File | Lines | Role | Verified |
|---|---|---|---|
| `index.html` | 917 | NearBuy marketing homepage (hero, categories, 6 shop cards, 4 product cards, offers, testimonials, footer). Hard-coded NearBuy copy/data (10 shops, 90 products, south Delhi). | Served 200 by static server |
| `site.css` | 1,251 | Public-site design system (navy `#06245e` + marigold `#f47718`, Fraunces + DM Sans). 252 classes. | Served 200; references 7 missing font files |
| `site.js` | 910 | Public-site behaviour: dropdowns, mobile drawer, search dialog, pincode form, enquiry + seller-registration forms, shop-list widget, reveal animations, motion toggle. Exposes `window.NBSite.{api,esc,money,store,toast}`. | `node --check` OK; API calls 404 (no backend) |
| `home.css` | 1,147 | **Orphaned alternate homepage** ("universal homepage", `.scene`, `[data-tilt]`, `[data-depth]`). Not linked by any HTML/JS. | Parses; dead code in this checkout |
| `home.js` | 504 | Behaviour for the alternate homepage above (tilt/parallax/portal tabs). Also POSTs to `/api/customer/enquiry`. Not loaded anywhere. | `node --check` OK; dead code |
| `package.json` | 16 | `nearbuy-one@2.8.0`, **zero dependencies**, engines `node>=22.5`. Scripts point at missing files (see §5). | Read; `npm start`/`build:netlify` fail |
| `netlify.toml` | 10 | Build = `npm run build:netlify`, publish `dist`, Node 22.16, nosniff + referrer headers. | Build now works (tool restored this pass) |
| `robots.txt`, `sitemap.xml` | 10 / 75 | SEO: sitemap lists 12 `nearbuy.in` URLs — **11 of 12 are 404** in this checkout (only `/` exists). | Verified by probe |
| `README.md` | 174 | Documents the *missing* NearBuy platform (server, SQLite, 4 portals, demo accounts **with passwords in plaintext**). | Docs ≠ code (B9) |
| `AUDIT.md` / `IMPLEMENTATION-REPORT.md` | 68 / 88 | Prior reports about the missing platform. Cite a different branch/commit (`arena/9d30d791…` @ `0c40932`) and test counts (85 / 42) that match neither each other nor this repo (33 in README). | Not reproducible here |
| `.gitignore` | 13 | Ignores `data/`, `*.sqlite*`, `.nearbuy-otp-key`, `node_modules/` (+ `dist/` added this pass). | — |

**Totals:** 13 files, 5,170 lines, ~500 KB, **1 commit**, no branches beyond `main` + this session branch.

### Searched for and NOT found (brief's assumed inputs)

Next.js / React / TypeScript (no `src/`, `app/`, `pages/`, `tsconfig.json`, lockfile — zero dependencies) ·
PostgreSQL / Prisma (no `prisma/`, no schema, no `DATABASE_URL` usage) · Razorpay code (only README
prose mentioning env vars) · Qikink (0 mentions) · product catalogue / CSV / JSON data (none — the only
"products" are 4 hard-coded cards in `index.html` and shop names) · supplier SKUs (none) ·
database dumps/migrations (none) · `.env` / `.env.example` (none) · images/fonts/logo (11 referenced, all missing) ·
portal apps (`/customer/`, `/seller/`, `/runner/`, `/admin/`, `/demo/` — all missing) · tests (none before this pass).

---

## 2. Architecture

### 2.1 Actual architecture in this checkout (verified by running it)

```mermaid
flowchart LR
  B["Browser"] -->|GET /| IDX["index.html<br/>NearBuy homepage, hard-coded data"]
  IDX --> CSS["site.css ✓ exists"]
  IDX -.->|link 404| BRAND["/public/assets/brand.css ✗"]
  IDX -.->|img 404| IMG["hero-street.jpg · shopkeeper.jpg<br/>courier.jpg · logo · 7 fonts ✗"]
  IDX --> JS["site.js ✓ exists"]
  JS -->|fetch same-origin| API["/api/customer/* ✗ 404<br/>no server in repo"]
  JS --> LS["localStorage<br/>nearbuy.motion · nb.location"]
  IDX -.->|52 internal links, 50 dead| PAGES["/shops/ /customer/ /seller/<br/>/admin/ /about/ … ✗ all missing"]
  HOME["home.css + home.js<br/>ORPHANED alternate homepage"] -.->|never loaded| IDX
  NET["netlify.toml"] -->|build:netlify| TOOL["tools/build-netlify.cjs<br/>(restored this pass)"] --> DIST["dist/ + _redirects<br/>/api/* proxy"]
```

Net effect today: the homepage *renders* (with broken images/fonts and brutalist fallback fonts),
navigation/search/pincode/enquiry are dead ends that fail gracefully (error toasts / empty states —
`site.js` genuinely handles the failure case), and every commerce function is absent.

### 2.2 Architecture documented in README/old reports (NOT in repo — unverifiable here)

A single Node ≥22.5 server (`server/index.js`, zero npm deps) serving static files + a JSON API from one
port (4173), one SQLite DB (`data/orders.sqlite`, `node:sqlite`), four SPA-ish portals
(`/customer/` 46 hash routes, `/seller/` 20, `/runner/` 9, `/admin/` 12) + public pages.
Server-authoritative pricing in paise, transactional multi-shop checkout with stock reserve/release,
idempotency keys, scrypt passwords, HMAC OTPs, HttpOnly session cookies + CSRF header
(`X-NearBuy-Request`) + same-origin checks, Razorpay only when keys set (webhook-verified),
seller/runner fulfilment loop with handover PIN + delivery OTP, audit log.
*This may all have existed in the author's other checkout — but none of it is in git, so none of it
can be audited, tested, or preserved from this repo.*

### 2.3 Recoverable API contract (from the surviving frontend — the only backend spec we truly have)

| Endpoint (in `site.js` / `home.js`) | Method | Payload / response shape inferred from client code |
|---|---|---|
| `/api/customer/search/suggest?q=&pincode=` | GET | `{products:[{id,name,unit,price(paise),categorySlug,shop:{name}}], shops:[{slug,name,locality,category,rating,categorySlug}], categories:[{slug,name,productCount}]}` |
| `/api/customer/serviceability?pincode=` | GET | success ⇒ store `{pincode, locality}` (`nb.location`), redirect `/shops/?pincode=` |
| `/api/customer/enquiry` | POST | `{name, contact, topic, message}` → `{reference}` shown in success panel |
| `/api/customer/seller/register` | POST | `{name,email,mobile,password,confirmPassword,businessName,category,shopType,terms}`; field errors via `error.data.field` |
| `/api/customer/shops?q,category,sort,open,delivery,pickup,pincode,page,limit=12` | GET | `{shops:[{slug,name,locality,category,categorySlug,rating,reviewCount,distanceKm,prepMinutes,productCount,badge,verified,isOpen,deliveryEnabled,deliveryFee, pickupEnabled,pickupFee}], total, pages}` |
| *(all mutations)* | — | Header `X-NearBuy-Request: 1`, `credentials: same-origin`, JSON bodies, errors `{error\|message, field?}` |

Note the contract is **NearBuy-shaped** (shops, pincodes, runners). A Still Form Studio POD store needs a
different domain (products→variants→print files→POD orders), so this contract does not transfer directly.

### 2.4 Target architecture for Still Form Studio (proposed, Phase 2 — not built yet)

```mermaid
flowchart TD
  CUST["Storefront (Next.js SSR/ISR)<br/>home · catalogue · PDP · cart · checkout"] --> API["Next.js Route Handlers / Server Actions (TS)"]
  ADMIN["Admin (role-guarded)<br/>catalogue · orders · fulfilment"] --> API
  API --> DB[("PostgreSQL via Prisma<br/>User · Product · Variant(supplierSku)<br/>Cart · Order · Payment · PODFulfilment · WebhookEvent")]
  API --> RP["Razorpay<br/>createOrder · verify signature<br/>webhook (idempotent)"]
  API --> QK["Qikink POD<br/>submit print order · track · webhook"]
  QK -->|"status/shipped callbacks"| WH["Webhook handlers<br/>raw-body sig verify + event dedupe"]
  RP --> WH
  API --> MAIL["Email/SMS provider (TBD)"]
  API --> OBJ["Object storage (designs/images)"]
```

---

## 3. Database schema review

**Present schema: none.** No DDL, no migrations, no Prisma schema, no SQLite file, no seed data in git
(`data/` is gitignored). Therefore Product / Variant / Cart / Payment / Order models **cannot be reviewed** —
they do not exist in this repo in any form.

For the record, the *documented* (unverifiable) NearBuy schema mentions tables `nb_users`, `nb_sessions`,
user/shop/runner profiles, shops, inventory, `nb_service_areas`, orders/deliveries, coupons, banners,
notifications, support tickets, `nb_audit_logs`. Treat as folklore until the real files/SQL are supplied.

**Proposed Still Form Studio schema (Phase 2 draft, paise integers for money, `supplierSku` unique):**
`User(id, email, name, role CUSTOMER|ADMIN, passwordHash/authProvider)` ·
`Address(userId, …)` · `Product(id, slug, name, description, basePricePaise, isActive)` ·
`ProductVariant(id, productId, sku, supplierSku UNIQUE, qikinkVariantId, size, color, priceDeltaPaise, isActive)` ·
`DesignAsset(id, variantId?, fileUrl, …)` (POD print file per design) ·
`Cart(id, userId|guestToken, expiresAt)` + `CartItem(cartId, variantId, qty)` ·
`Order(id, code, userId, subtotal/discount/tax/shipping/totalPaise, status, idempotencyKey UNIQUE)` +
`OrderItem(orderId, variantId, supplierSku snapshot, unitPricePaise, qty)` ·
`Payment(id, orderId, providerOrderId, providerPaymentId, status, method)` ·
`PodFulfilment(id, orderId, qikinkOrderId, status, tracking)` ·
`WebhookEvent(id, provider, eventId UNIQUE, rawPayloadHash, processedAt)` ·
`Coupon`, `Review(verifiedPurchase)`, `AuditLog`. Full DDL belongs in the Phase 2 Prisma schema —
deliberately **not** scaffolded yet (see §10 decision).

---

## 4. AuthN / AuthZ review

* **Present code:** no auth UI or logic at all — "Sign in" links to the missing `/customer/login/`.
  The client helper sends cookies same-origin + the `X-NearBuy-Request` header on mutations (good CSRF
  defence-in-depth pattern *if* the missing server enforced it as documented).
* **Client-side:** `esc()` HTML-escaping is applied consistently to server strings before `innerHTML`
  (search + shop cards) and IDs/slugs are `encodeURIComponent`-ed — XSS hygiene in the fragment is good.
  Minor: numeric fields (`rating`, `distanceKm`, `prepMinutes`, counts) are interpolated unescaped —
  safe only if the server guarantees numbers; enforce `Number(...)` coercion server-side in Phase 2.
  No `eval`/`document.write`. `localStorage` holds only motion preference + pincode/locality (non-sensitive).
* **🔴 Credential exposure in docs:** `README.md` publishes demo passwords (`Customer123!`, `Seller123!`, …)
  for all four roles. Acceptable *only* for a never-deployed sandbox with the documented guards; dangerous
  if that backend is ever deployed with seed defaults. Rotate/remove before any public deployment.
* **Missing server ⇒ cannot verify:** password hashing, session fixation/expiry, role checks per route,
  admin gating, rate limiting, OTP handling — all described in docs, none auditable here.
* **Still Form target:** Auth.js (credentials + optional Google OAuth), `ADMIN` role guard in middleware +
  per-route checks, HttpOnly secure cookies, CSRF tokens on mutations, rate-limited auth endpoints.

## 5. Defects found (all reproduced by running commands this pass)

| # | Severity | Defect | Evidence |
|---|---|---|---|
| B1 | 🔴 Blocker | `npm start` dead: `server/index.js` missing | `MODULE_NOT_FOUND` (Node 22.22) |
| B2 | 🔴 Blocker | `npm run build:netlify` dead: `tools/build-netlify.cjs` missing (Netlify deploy impossible) | `MODULE_NOT_FOUND` → **fixed this pass** (tool restored + tested) |
| B3 | 🔴 Blocker | `npm run seed:demo` dead: `tools/seed-demo.cjs` missing | `ls tools/` → No such file |
| B4 | 🟠 High | `npm test` **false green**: exit 0 with **0 tests** (glob matched nothing) | TAP `tests 0` → **fixed this pass** (real suite added: 5/5 pass) |
| B5 | 🟠 High | 11 referenced assets missing → 404s: `brand.css`, logo, 3 photos, 6 font files (hero image, og:image, favicon all broken) | Static probe: 404s; pinned by test |
| B6 | 🟠 High | 50 of 52 unique internal links in `index.html` 404 (all portals/pages the homepage sells) | Probe: `/shops/`, `/customer/` → 404 |
| B7 | 🟠 High | All 5 client API endpoints 404 → search, pincode, enquiry, seller-register, shop list non-functional (UI degrades gracefully) | Probe: `/api/customer/enquiry` → 404 |
| B8 | 🟡 Medium | `home.css`/`home.js` orphaned duplicate homepage system; 45 CSS classes collide with `site.*` (`.btn`, `.hero`, `:root` vars differ), both bind `#motionToggle`/`nearbuy.motion` — loading both would conflict | Grep: 0 references; selector mismatch (`.scene`/`[data-tilt]` absent in DOM) |
| B9 | 🟡 Medium | Docs describe a different (missing) codebase; test counts disagree (33 vs 42 vs 85); AUDIT cites branch/commit not in history (repo has 1 commit) | `git log --all` = `4ca60b4` only |
| B10 | 🟡 Medium | `sitemap.xml` advertises 12 URLs, 11 are 404; `canonical`/`og` point at `nearbuy.in` | Probe + file read |
| B11 | 🟡 Medium | Naive static serving exposes `package.json`/docs (python `http.server` serves repo root) — the restored Netlify allowlist build prevents this in production | Probe: `/package.json` 200 locally |
| B12 | 🟢 Low | No CSP header (only `nosniff`/referrer in `netlify.toml`); inline `<script>` in `index.html` means a future CSP needs nonce/hash care | `netlify.toml` read |
| B13 | 🟢 Low | Hard-coded counts/prices/offers in HTML (10 shops, 90 products, coupon expiry "14 Dec") will silently rot; nothing syncs them to a DB | `index.html` read |

## 6. Environment variables

**In this repo:** no `.env*` file exists; nothing reads `process.env` (no server code).
Documented-but-absent NearBuy vars (from README/reports): `PORT`/`HOST`, `NODE_ENV`, `SEED_DEMO`,
`NEARBUY_DB`, `NEARBUY_OTP_SECRET`, `DELIVERY_OFFER_SECONDS`, `COOKIE_SECURE`, `DEV_MAIL_PREVIEW`,
`RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `DEMO_SANDBOX`, `RESET_DEMO_PASSWORDS`,
`NEARBUY_API_ORIGIN` (the only one now consumed — by the restored build tool).

**Still Form Studio — required, ALL currently missing (to be created in Phase 2, never committed):**
`DATABASE_URL` (Postgres) · `AUTH_SECRET` (+ `AUTH_URL`) · `NEXT_PUBLIC_SITE_URL` ·
`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` · `QIKINK_API_KEY`, `QIKINK_API_SECRET`,
`QIKINK_BASE_URL`, `QIKINK_WEBHOOK_SECRET` (exact names TBD against Qikink docs — **no Qikink docs/code in repo**) ·
`GOOGLE_CLIENT_ID/SECRET` (optional) · email/SMS provider keys (provider TBD) ·
object-storage keys for print files (provider TBD) · `ADMIN_SEED_EMAIL/PASSWORD` (one-off bootstrap).

## 7. Missing features (Still Form Studio POD scope vs. reality)

Everything on the target list is missing: catalogue with variants/sizes/colours · supplier-SKU mapping ·
design/print-file upload · cart · server-priced checkout · addresses · Razorpay order+verify+webhook ·
Qikink order submission/tracking/webhook · order history · admin catalogue/order management · auth ·
coupons · reviews · SEO metadata per product · transactional email/SMS. The fragment's only transferable
assets are design-system *patterns* (editorial CSS approach, `esc()`/toasts/reveal/motion-preference code)
and the recovered API-degradation behaviour — brand, copy, data model and URLs are NearBuy-specific.

## 8. Implementation sequence (Phase 2, once §10 is decided)

0. **Recover or discard:** user supplies missing NearBuy files *or* confirms greenfield Still Form Studio. Pick stack in writing.
1. **Scaffold:** Next.js (App Router) + TypeScript + Tailwind, ESLint/Prettier; Postgres via Docker Compose locally; Prisma schema (§3) + first migration; `.env.example` (§6).
2. **Catalogue:** admin CRUD + CSV import keyed by `supplierSku` (your Qikink SKUs preserved verbatim); product/variant pricing in paise; image/design upload to object storage.
3. **Storefront:** home, collection, PDP (variant picker), search — SSR/ISR, per-product SEO/OG metadata, sitemap generation.
4. **Cart & checkout:** server-repriced cart (guest + user), address book, coupon validation, tax/shipping rules, idempotent order creation.
5. **Auth:** Auth.js credentials (+Google), role guards, account pages (orders, addresses).
6. **Payments:** Razorpay create-order → checkout.js → signature verify **and** webhook reconciliation; `WebhookEvent` dedupe; payment-failure recovery. Test-mode only until live keys.
7. **POD fulfilment:** Qikink client (submit/track/cancel) behind an adapter interface; webhook status sync; admin fulfilment view; failure/alert path when POD rejects.
8. **Admin:** catalogue, orders, payments, POD jobs, coupons, audit log.
9. **Hardening:** CSP + security headers, rate limits, error tracking, analytics, a11y pass, performance budgets.
10. **Deploy:** managed Postgres + Next host; env-secrets checklist; smoke-test checklist (§9); go/no-go on live Razorpay/Qikink keys.

## 9. Testing plan (and what was actually tested this pass)

**Executed this pass:** `npm start` ✗ B1 · `npm test` → now **5/5 pass** (`tests/site-fragment.test.cjs`:
fragment integrity, JS syntax, hook wiring, pinned missing-asset list, Netlify build contract) ·
`npm run build:netlify` ✗→✓ (fails without origin; allowlist + `_redirects` verified) ·
static probes: `/`, `/site.css`, `/site.js` 200; portals/assets/API 404 as tabled · `node --check` on both JS files ✓.
**Not tested (cannot be):** any backend, DB, auth, payment, POD — none exists here. Browser/visual testing was
not performed; claims stop at HTTP + unit level.

**Phase 2 plan:** unit tests (money math, webhook signature verify, coupon rules) · integration tests against
ephemeral Postgres (Prisma) for cart/checkout/idempotency · contract tests for Razorpay/Qikink adapters with
recorded fixtures · Playwright E2E (browse→cart→pay(test)→order→POD job→admin) · security checklist
(authz matrix per route, CSRF, webhook replay, price tampering) · a11y (axe) + Lighthouse budgets ·
pre-launch smoke script against staging with test keys.

## 10. Decisions needed from you before Phase 2 writes code

1. **Source of truth:** (a) greenfield Still Form Studio on Next.js/Postgres/Prisma in this repo (NearBuy fragment archived as reference), (b) you re-upload the missing NearBuy `server/`+portals+tests and we restore that platform first, or (c) evolve the existing Node/SQLite stack (contradicts the stated Next.js preference)?
2. **Catalogue:** where is the product/supplier-SKU data (CSV/link)? Zero such files are in the repo.
3. **Providers:** Razorpay test keys + Qikink credentials/docs available? Which email/SMS provider?
4. **Brand assets:** Still Form Studio logo/fonts/colours/product imagery — none in repo (NearBuy assets are missing too).

*Until (1) is answered, scaffolding would either duplicate the stack (forbidden by your own brief) or
guess at SKUs/contracts. The two safe repairs above (Netlify build tool + honest tests) are stack-agnostic
and committed-ready; everything else waits for your decision.*

---
*Appendix sources: `README.md`, `AUDIT.md`, `IMPLEMENTATION-REPORT.md` (treated as unverified claims, §2.2/B9);
all other statements trace to files/probes listed in §1/§5/§9.*

---

## Addendum — Phase 2 decisions & scaffold (same day, after owner answers)

**Owner decisions:** (1) greenfield Still Form Studio on Next.js/PostgreSQL/Prisma, NearBuy fragment archived
as reference; (2) catalogue CSV to be uploaded by owner (none exists yet); (3) no Razorpay/Qikink access yet —
providers deferred, adapters fail closed, no payment/POD is ever simulated.

**Built in `apps/still-form-studio/`:** Next.js 15.5 + React 19 + TypeScript App Router storefront
(home/shop/PDP), guest cookie cart with server-side repricing (`src/lib/cart.ts`), checkout + order creation
via Prisma (PostgreSQL, money in paise, `supplierSku` unique/preserved), order lookup page, single-admin
login + order list, Razorpay/Qikink adapters (payload builders + HMAC signature verification, fail-closed),
catalogue CSV importer (dry-run default), Prisma schema + sample seed (SAMPLE- SKUs, clearly labelled),
Docker Compose Postgres, `.env.example`. Root repairs from §5/B2/B4 also landed (`tools/build-netlify.cjs`,
`tests/site-fragment.test.cjs`).

**Verified by execution:** root `npm test` 5/5 · app `npm test` **21/21** (money/cart/providers/CSV) ·
`prisma validate` ✔ · `prisma generate` ✔ · `tsc --noEmit` clean · `next build` ✔ (11 routes) ·
catalogue importer dry-run on a sample CSV ✔ and rejection of a supplier-SKU-less CSV ✔ ·
live HTTP probes: `/`, `/shop`, PDP, `/cart`, `/checkout`, `/orders/[code]` 200 with labelled sample data;
`/admin` → 307 to login; checkout/admin-login return honest **503** while DB/credentials are unconfigured.

**Not verified (sandbox limits, stated plainly):** live PostgreSQL end-to-end (no Postgres/Docker in the
sandbox, and Prisma's engine CDN `binaries.prisma.sh` is outside the sandbox network allowlist — generation
was completed with the TypeScript `prisma-client` generator + pg driver adapter instead). On a normal
machine: `docker compose up -d && npm i && npm run db:generate && npm run db:migrate -- --name init && npm run db:seed`.
Razorpay/Qikink live calls are **untested by design** (no accounts yet); their endpoints must be reconciled
with official docs when keys arrive. Next steps for the owner: upload the catalogue CSV, provide a database
host + `ADMIN_*` secrets via environment (never git), then Razorpay test keys and Qikink account/docs.

---

## Addendum 2 — Phase 2 UI: premium brand identity & design system (2026-12-28)

**Brief implemented in `apps/still-form-studio/`:** “A Quieter Kind of Statement” — warm ivory/beige/charcoal
palette, Fraunces + Inter self-hosted (Fontsource), editorial layouts, 4:5 product ratio, 4px spacing scale,
1080/760/520px breakpoints, quiet motion only (fades + underline grows, reduced-motion respected).
Shared components: Header (announcement bar, category nav, mobile menu), Footer (statement + columns +
newsletter), ProductCard, CategoryPage, RevealObserver. All 23 requested pages exist:
Home, Shop All, Men, Women, Kids, Accessories, Home & Living, Drinkware, Stationery, Pet Collection,
Product Details, Search, Cart, Checkout, My Account, Order Tracking, About, Contact, FAQ,
Shipping / Returns / Privacy / Terms policies. Catalogue gained a `category` taxonomy (Prisma + samples);
sample catalogue now spans all 8 collections with SAMPLE- SKUs clearly labelled.

**Verified by execution:** `prisma validate` ✔ · `tsc --noEmit` clean · app tests **25/25** (incl. taxonomy/
search) · root tests 5/5 · `next build` ✔ (27 routes) · live probes: every requested page HTTP 200,
unknown policy 404, contact/checkout APIs honest 503 without DB. **Not verified:** visual/browser rendering
(no browser automation in sandbox — HTTP + build level only), live DB end-to-end (same sandbox limits as
Addendum 1), real product photography (none supplied; tonal monogram cards are the intentional placeholder
system until real photos/CSV arrive). Contact/newsletter store to DB when configured; until then they say so.

---

## Addendum 3 — Phase 3: master catalogue (151 products) & database (2026-12-28)

**Source:** owner-uploaded list (151 rows: S.No, Main Category, Sub-Category, Product Name, SKU/Code).
Transcribed verbatim into `apps/still-form-studio/src/lib/master-catalogue.ts` — every supplied name,
category, subcategory and Qikink code preserved; “—” became null (never invented). Re-running the importer
is idempotent (upsert by slug + sourceRow); imports land as **DRAFT/unpublished with zero variants** because
the upload supplied no prices, sizes, colours, images or availability — none were generated.

**Verified counts (script + tests):** 151 products · **79 with code / 72 without** (matches owner's stated
split exactly) · 10 main categories (Men & Unisex 42, Women 24, Kids 9, Headwear 11, Bags 8, Accessories &
Tech 19, Drinkware 8, Home & Living 19, Stationery 9, Pets 2) · 25 subcategories · S.No 1–151 consecutive ·
zero duplicate codes/names. **One anomaly flagged & preserved:** S.No 151 “Unisex Dog T-Shirts” code arrived
as the single character `w` (presumed truncated in the upload) — kept verbatim, warned in every report,
owner confirmation requested. Slugs are deterministic from names; collisions would suffix `-${sno}`.

**Schema (Phase 3):** Category/Subcategory (verbatim names, slug uniques), Product (+supplierName,
qikinkProductCode unique-nullable, sourceRow unique, tags, seoTitle/Description, status DRAFT/PUBLISHED/
ARCHIVED, category/subcategory relations; legacy storefront slug synced via mapping), ProductVariant
(pricePaise now nullable, inventoryQty nullable, availability UNKNOWN default, size/colour nullable),
ProductImage, ProductAttribute (capacity/dimensions/compatibility…), SupplierReference,
SupplierVariantReference, Collection/ProductCollection. Storefront reads PUBLISHED only. Migration
`20261228120000_master_catalogue` is hand-written (sandbox has no Prisma engine network) — **must be
verified with `prisma migrate diff` on a networked machine** before production use; no live DB exists in
this sandbox, so `--apply` was NOT executed here (dry-run + report + CSV export were). Admin
`/admin/products` enforces the expected count of 151.

**Verified by execution:** transcription counts above · `prisma validate` ✔ · `tsc` clean · tests **33/33**
app (incl. 8 new master-catalogue tests) + 5/5 root · importer dry-run & JSON report ✔ · CSV export 152
lines ✔ · `next build` ✔ · preview probes 200 (storefront/samples unaffected), `/admin/products` 307→login.

---

## Addendum 4 — Phase 4: complete storefront homepage & collections (2026-12-28)

**Rule change implemented:** storefront is now **database-only, PUBLISHED-only**. The in-code sample fallback
was removed from rendering (`getCatalogue()` returns `unconfigured` + empty when no DB) — SAMPLE_PRODUCTS
remains seed/test data only. No unpublished product (incl. all 151 master drafts) can render; no fake
reviews, discounts or sales numbers exist anywhere (discount % computed only from real compare-at prices;
“New” = created ≤30 days ago from real timestamps; Best Sellers section renders only when real
`salesCount > 0` — new DB field, incremented only by future payment confirmation).

**Homepage (all 17 brief sections):** announcement bar · premium sticky nav (Home/Shop/Men/Women/Kids/
Accessories/Home & Living/About + Search/Account/Bag-with-live-count/mobile menu) · full-width editorial
hero with Shop Now · featured collection tiles with real counts · Best Sellers (real-count gated) ·
New Arrivals · Men/Women/Kids/Accessories/Lifestyle & Home spotlights · brand story · lifestyle tonal
panels (no fake photography) · newsletter band · social section (honest “profiles open at launch” —
no invented profile URLs) · footer. **Shop:** URL-driven category chips, min/max ₹ price, available-only,
sort (featured/newest/best-selling/price/name), 12/page pagination. **Cards:** DB image when present else
tonal monogram, New/−% badges (real rules), colour swatches, quick-view link, price-at-launch when unpriced.

**Verified by execution:** `prisma validate` ✔ · migration `20261228130000_sales_count` added · `tsc` clean ·
tests **39/39** app (+6 shop-filter tests; 2 initial failures traced to a test-helper bug, fixed) + 5/5 root ·
`next build` ✔ · probes: home/shop/filtered URLs 200 with filter UI + honest unconfigured notice; sample PDP
correctly 404 (DB-only); zero sample-product leakage into HTML. **Not verified:** DB-backed rendering with
real published rows (no Postgres in sandbox — run seed/import+persist flow on a networked machine), browser
visuals, real photography/product images (none supplied), cart-count badge in a real browser (cookie logic
unit-probed only via curl HTML).

---

## Addendum 5 — Phase 5: advanced product detail pages & variant engine (2026-12-28)

**PDP (`/shop/[slug]`, unique DB slug, published-only):** gallery with main stage + thumbnails from
ProductImage (variant images switch the stage when their variant is selected; monogram panel when no
photography exists yet) · name · live selected-variant price with compare-at shown only when configured ·
dynamic selectors · quantity (capped by tracked inventory) · **Add to Bag + Buy Now** (both write the exact
variantId+qty to the cart cookie; checkout reprices server-side) · description · specifications table
(category/sub-category/supplier/Qikink code when supplied/product attributes) · size guide (honest: lists
real available sizes + fit guidance, exact cm measurements on request — none invented) · shipping +
returns accordions · related products (same sub-category → same category) · recently viewed (localStorage,
browser-only, renders nothing on first visit).

**Variant engine (`src/lib/variant-engine.ts`, pure + tested):** dimensions are derived ONLY from real DB
variants — Colour/Size first-class, then configured attributes (capacity, dimensions, compatibility,
material, finish, model…) in alphabetical order with canonical size ordering (S→XXL…). Works unchanged for
clothing, one-size accessories, drinkware (capacity), phone accessories (compatibility) and home products
(dimensions/material). Rules: a value/combination is selectable only if a purchasable real variant matches
(price present, not OUT_OF_STOCK, inventory ≠ 0); unavailable values render disabled; non-existent
combinations can never be purchased; default selection prefers the first purchasable variant; variant
images/prices/SKUs follow the matched variant. One real bug found by tests and fixed: partial selections
must ignore unpicked dimensions in matching.

**Data:** catalogue mapping now carries per-variant attributes + imageUrl, product images/attributes and
qikinkProductCode from the DB. Admin-configurable via ProductAttribute rows (no code changes needed for
new attribute types).

**Verified by execution:** `prisma validate` ✔ · `tsc` clean · tests **48/48** (9 new variant-engine tests:
clothing/drinkware/phone/one-size derivation, combo availability, purchasability gates, pricing, quantity
caps) + 5/5 root · `next build` ✔ · probes: storefront 200s, PDP slugs 404 DB-only (no live product in
sandbox). **Not verified:** live PDP rendering against seeded Postgres rows and real browser interaction
(gallery switching, Buy Now flow) — needs a networked machine with DB; logic is unit-tested, HTTP layer is
build-probed only.


---

## Addendum 6 — Phase 6: professional cart & checkout (2026-12-28)

**Cart (`/cart`):** line images/monograms, product links, variant label + SKU, unit price; **size/colour
(and any configured dimension) switching** via the Phase 5 variant engine — only real purchasable
combinations selectable, server reprices on refresh; quantity stepper + direct input capped by tracked
inventory; remove; stale/out-of-stock rows shown honestly with removal (never priced). Summary panel:
subtotal, discount, shipping (Free or fee + "add ₹X more for free shipping"), GST line when configured,
total. **Coupons**: apply/remove via `POST /api/coupons/validate` (server-priced, code kept in
`sf_coupon` cookie). Cart persists 30 days in the `sf_cart` cookie ({variantId, qty} only — prices are
never stored client-side); shared cookie helpers centralised in `src/lib/cart-client.ts`.

**Checkout (`/checkout`, one page):** customer (full name, email, 10-digit Indian mobile), delivery
(house/flat, street/area, landmark, city, state dropdown of all Indian states/UTs, PIN, country India),
coupon, payment method; sticky server-priced order summary (images, variants, qty, unit + line prices,
discount, shipping, GST, COD fee when chosen, total). Loading (submitting/payment/confirming), banner +
per-field errors with retry, and success redirect to the order page. Idempotency-Key is stable across
retries (replay returns the original order; unique-constraint race handled).

**Config (`src/lib/store-config.ts`, env-driven, unit-tested):** `SHIPPING_FEE_PAISE` (₹79),
`FREE_SHIPPING_THRESHOLD_PAISE` (₹999, after discount), `GST_RATE_BPS` (0 default; inclusive-prices
extraction for display or exclusive add-on via `GST_PRICES_INCLUDE_TAX`), COD (`COD_ENABLED`,
`COD_FEE_PAISE`, `COD_MAX_ORDER_PAISE`, `COD_EXCLUDED_PIN_PREFIXES`) offered **only** when enabled AND
Qikink fulfilment is configured AND PIN/total eligible — re-checked server-side.

**Payments:** Razorpay orders are created server-side against the stored total after the order is priced;
the browser only opens the hosted modal (publishable key id + provider order id) and the callback is
verified with HMAC-SHA256 (`/api/payments/razorpay/verify`) before the order is marked PAID and
`Product.salesCount` is incremented by real paid quantities. `POST /api/payments/razorpay/order` powers
the order-page "Pay now" retry. COD orders skip provider calls and stay clearly marked pay-at-delivery.

**Security:** all totals recomputed server-side (`priceCart` + store config); availability/inventory
validated (out-of-stock/zero-inventory excluded, quantities capped with adjustment notices); coupon
usage counted transactionally inside order creation; Indian mobile/PIN/state validation in
`src/lib/validation.ts` enforced on the server; no request bodies/addresses/secrets are logged.

**Fail-closed:** checkout accepts nothing until the database is configured AND (Razorpay keys exist OR
approved COD is available) — 503 with no order created. Live probing confirmed 503s + the 422 field-error
shape with no DB in the sandbox; full Razorpay/COD transactions still need a networked machine with test
keys + Postgres. Schema: migration `20261228140000_phase6_checkout` (address split, codFee, paymentMethod,
coupon maxUses/usedCount) — hand-written, verify with `prisma migrate diff` before deploying.

Verified: prisma validate ✔ · tsc clean · **62/62** app tests (+14 Phase 6) + 5/5 root · `next build` ✔
(30 routes) · live probes (pages 200; coupon 503 without DB; invalid mobile 422; valid checkout 503
fail-closed; payment endpoints 503). Not verified: real Razorpay/COD transactions, DB-backed
cart→checkout→verify flow against Postgres (no DB/network for Razorpay here), browser visuals.


---

## Addendum 9 — Phase 9: advanced admin dashboard (2026-12-28)

**Auth (`src/lib/auth.ts`, `admin-guard.ts`):** two env-only accounts — ADMIN (full) and STAFF
(orders/customers ops; no product/catalogue writes, no audit log) selected by email at sign-in.
Passwords verify constant-time, preferring `*_PASSWORD_SCRYPT` hashes (scrypt$N$r$p$salt$hash,
`hashPassword()` helper) over plaintext env fallbacks; nothing hardcoded. Sessions: HMAC-signed
v2 tokens (`sf2.<role>.<exp>.<sig>`, legacy tokens still accepted as ADMIN), HttpOnly +
SameSite=Lax + Secure-in-prod cookies at `Path=/` (the old `/admin` path silently excluded
`/api/admin/*`). Login rate limiting: 5 failures -> 15-minute lockout keyed by hashed
email+IP, HTTP 429 + Retry-After. Mutating APIs enforce same-origin. Sign-in outcomes and every
admin mutation write AuditLog rows (operational fields only — never secrets or customer PII
beyond order codes/emails needed for ops).

**Dashboard (`/admin`):** total orders, today's + this month's orders (IST day/month bounds),
total paid revenue, paid orders, pending payments, cancelled orders, published + draft products,
10 recent orders, top-5 best sellers by real `salesCount`. All aggregates come from Prisma
counts/aggregates over live rows; without a database the page says so instead of showing numbers.

**Products:** list with search (name/slug/Qikink code) + status/category filters + pagination;
create/edit editor (details, storefront + catalogue categories, Qikink code verbatim, tags,
attributes, multi-URL images, variant rows with SKU/supplier SKU/size/colour/price/compare-at/
inventory/availability/attributes/image); publish/unpublish/archive from the list; permanent
delete only before any orders exist (409 otherwise — archive instead). Variant reconciliation on
save preserves order-referenced variants (deactivated, never deleted). APIs under
`/api/admin/products` are ADMIN-write, STAFF-read.

**Categories:** main categories + subcategories (create/activate/deactivate/delete with
product-reference guards), slugs derived from verbatim names.

**Orders:** search (code/email/name/phone) + status/payment/method/date filters; detail with
customer/delivery (houseFlat/street/landmark), item snapshots + supplier SKUs, money breakdown,
payment + Qikink fulfilment records; actions — status transitions validated server-side
(online orders can never be hand-marked PAID; paid cancellations route via REFUND_PENDING;
COD collects on DELIVERED and counts sales once), POD status + tracking/AWB, private internal
notes, cancellation reason, refund-request tracking. STAFF may operate orders.

**Customers:** directory aggregating registered accounts + guest checkout emails (order counts,
paid-only spend, last order, account status), search + pagination; detail with contact, saved +
order shipping addresses, full order history, and ADMIN account activate/deactivate.

**Import/Export (`/admin/import-export`, ADMIN):** browser CSV import reusing the Phase 1
parser — dry-run validation first, apply is all-or-nothing upsert (new products land as Draft),
2 MB cap; export downloads the live catalogue in the same CSV format. The Phase 3
151-product manifest panel is retained on the products page.

**Schema:** migration `20261228150000_phase9_admin` (order internalNotes/cancellation/refund
tracking, User.isActive) — hand-written, verify with `prisma migrate diff` before deploying.
CSV import UI takes hosted image URLs (no object storage configured yet — stated in the UI).

Verified: prisma generate ✔ · tsc clean · **73/73** app tests (+11 Phase 9: scrypt, roles,
token tampering, rate limiter, transition matrix, IST bounds, same-origin, pagination, product
payload) + 5/5 root · `next build` ✔ (48 routes) · live probes with test env accounts:
unauthenticated pages 307 -> login, APIs 401; 5 bad logins -> 429 lockout; STAFF can open
dashboard/orders but is 403 on product writes and redirected from audit/import-export;
ADMIN reaches every section; cross-origin writes 403; authed APIs without a DB return honest
503s. Not verified: DB-backed CRUD/order-ops flows against Postgres (no database in sandbox),
browser visuals, production cookie behaviour behind a real proxy.
