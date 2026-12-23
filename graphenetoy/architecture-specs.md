# GrapheneToy — Architecture Specs

The working record of architectural decisions for this app. **Read this before making any
structural decision, and update it after making one.**

## Source of truth

**`Toy_Store_Ecommerce_System_Design.md`** (RFC TSE-SD-001 v1.1) is the governing design.
This file summarises it and logs how it is being implemented.

- When stuck on an architectural decision, consult the RFC section listed below.
- If the RFC and this file disagree, the RFC wins, unless an ADR here explicitly records
  the change.
- Never silently resolve an RFC open decision (§17.1). Ask the project owner, then record
  the answer as an ADR.
- **UI** (fonts, colours, spacing, radii, elevation, motion, voice) follows
  **`graphenetoy_design_system.md`** (ADR-010). Its tokens live in `src/app/globals.css`;
  use them rather than raw hex values, px sizes or new fonts.
- Add decisions as `ADR-NNN` entries (newest at the bottom). Never delete one; mark it
  `Superseded by ADR-NNN`.
- **Order note:** ADR-034 to 039 are from Deepti's branch (numbered there, merged later) and sit after ADR-040 to 043, which were written first on this branch; the numbers are unique, so read by number, not by position.

### RFC quick index

| Topic | RFC section |
| --- | --- |
| Goals / non-goals / assumptions | §2 |
| Architecture, request path, trust boundaries | §4 |
| Next.js rules, Better Auth, module list, adapters | §5 |
| Catalog, search, cart, checkout, payments, shipping, orders | §6 |
| Data model, indexes, inventory invariant | §7 |
| API routes and contract rules, Delhivery operations | §8 |
| Request lifecycles (checkout, reservation, shipping) | §9 |
| Idempotency and recovery scenarios | §10 |
| Caching and DB performance | §11 |
| Security controls | §12 |
| Monitoring, logging, backups | §13 |
| Environments, deployment, CI/CD | §14 |
| Tests and release gates | §15 |
| Milestones M1–M5 | §16.2 |
| Open decisions | §17.1 |
| Folder structure | Appendix A |
| Environment variables | Appendix B |

---

## Current State

_Last updated: 2026-12-21_

- **Milestone:** M1 (Foundation) — in progress.
- Done: Next.js 16 + TypeScript app scaffolded (App Router, `src/`, Tailwind, ESLint).
- Done: shadcn/ui initialised (ADR-007). `src/components/ui/button.tsx`, `src/lib/utils.ts`;
  placeholder home page uses Button.
- Done: `src/lib/env.ts`, `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/server/authz.ts`,
  `src/lib/prisma.ts`, and provider/Inngest stubs added.
- Done: Full PostgreSQL database schema (`prisma/schema.prisma`), ordered migrations
  `001_auth`–`012_search_and_constraints`, development seed (`prisma/seed.ts`), ER diagram
  (`prisma/ERD.md`), and PGlite schema/constraint integration tests (`tests/integration/database-schema.test.mjs`) (ADR-008).
- Done: Migrations deployed to local Postgres (`GrapheneToy` db); `.env.local` created
  (gitignored) pointing `DATABASE_URL`/`DIRECT_URL` at it.
- Done: Better Auth sign-in methods — email/password, Google OAuth, phone OTP — plus
  last-login-method tracking (ADR-009). Migration `013_phone_number` adds
  `User.phoneNumber`/`phoneNumberVerified`.
- Done: Design system tokens from `graphenetoy_design_system.md` wired into
  `globals.css` + `layout.tsx` (ADR-010).
- Done: Auth UI on the design system: `/login`, `/signup` (Google, phone OTP, email +
  password) and `/reset-password`, in `src/app/(auth)/`.
- Done: Transactional email via Resend (ADR-011): password reset and email verification
  emails, templates in `src/server/emails/`, every send recorded in `Notification`.
- Done: API conventions (`src/server/api/`: error envelope, Zod input parsing, JSON auth
  checks), Upstash rate limiting (`src/server/rate-limit.ts`), and the catalog module
  (`src/modules/catalog/`) with public read APIs `GET /api/products`,
  `/api/products/[slug]`, `/api/categories`, `/api/brands` (ADR-012). Dev seed expanded
  to 25 products (23 published, 1 draft, 1 archived) across 8 categories + 3 subcategories.
- Done: Storefront UI merged from `Deepti-s04/fata-kaccha` (ADR-013): landing page,
  toy detail (`/toys/[id]`), account page, header/footer, bag drawer. Still uses
  hard-coded sample data (`src/modules/catalog/sample-*.ts`), not the catalog API.
- Done: `/shop` product listing page (ADR-014): every published toy with search, category,
  age, brand, price and stock filters, sorting and numbered pagination, live from the
  catalog. The landing page (`/`) and `/toys/[id]` are still Deepti's sample-data design.
- Done: `/checkout` review step (ADR-015): bag persisted in the browser, live prices/stock
  via a Server Action, suggestions to keep shopping. Payment not wired.
- Done: Checkout with payment (ADR-016): sign-in required, saved Amazon-style delivery
  addresses (Google Maps autocomplete / current location / PIN-code lookup, server-side key),
  UPI / card / net banking through Razorpay Standard Checkout, Cash on Delivery (₹49 fee, up to
  ₹5,000), stock reservation with 15-min expiry, verified capture + webhook, `/checkout/success`.
  Needs `RAZORPAY_*` and `GOOGLE_MAPS_API_KEY` in `.env.local` to switch on online payment and
  map search. Migration `014_checkout`.
- Done: Product page upgrade (ADR-017): photo carousel, favourites heart (device-local),
  Add to cart / Buy now, star rating under the title, details tabs (play guide, about, box,
  safety & specs), Amazon-style ratings & reviews with write/edit/delete. Migration
  `015_reviews_and_product_details`.
- Done: Order-confirmed email (ADR-018): outbox → Inngest → Resend, retried, sent once.
  SMS function written but switched off until the client's DLT/2Factor setup.
- Done: Admin area at `/admin` (ADR-019): dashboard, orders, inventory, products, reviews. One admin role.
- Done: Kids' play profiles on `/account` (ADR-028): name + date of birth, age worked out on every visit, two cards per row, gender (migration `017_kid_gender`, ADR-029). Migration `016_kid_profiles`.
- Done: Header search with suggestions and fuzzy name/type matching (ADR-032). Migration `018_fuzzy_search` (pg_trgm).
- Done: Gift packing at checkout (ADR-038): box, carry bag, filler, chocolates, stickers, extras, message. Migration `019_gift_pack`. Prices are placeholders.
- Done: Dark theme (ADR-039): Light / Dark / Match my device on My account, saved on the device.
- Done (ADR-040 to 052, 2026-12-12 to 2026-12-19): coupons and offers with a gift-card page; Cloudinary photo uploads; Cash on Delivery with a 10% online advance; admin bulk edit, CSV import/export, coupon management, Admins (team) page and a shadcn restyle; verified-purchase-only ratings; landing category cards and bordered bands; Delhivery shipments (dry run by default, auto-created on confirmation), tracking sync, pickup requests, customer tracking page and email/WhatsApp updates (migrations `019`–`022`); gift packing with admin-managed prices and stock (`023`); Amazon ASIN on products (`024`).
- Done (ADR-053, 2026-12-21): code-review fixes: retrying checkout after a failed payment, failed Razorpay webhook events retried by a cron, coupon use kept for a late payment, safe Delhivery booking after a timeout, coupon checks that don't drop the coupon when throttled, price above zero, rate limits that fail closed for money paths, case-insensitive CSV SKUs, trusted Cloudinary ids.
- Catalogue: 549 products imported from the client's stock sheet, Google Sheet listings and PDFs (photos on Cloudinary, ASINs). 50 have full details, 44 are published. Copied to Neon with 500 units each on 2026-12-19 (Neon has no users yet).
- Not started: Docker Compose, CI, 2Factor SMS wiring, `/terms` and `/privacy` pages, refunds and the 7-day replacement flow, GST invoices.

## Next Steps (M1 — Foundation)

Exit criteria (RFC §16.2): local one-command setup; migrations run; CI green.

- [ ] Get answers to the RFC §17.1 open decisions (see below).
- [ ] Create the Appendix A folder structure (`modules/`, `server/`, `lib/`, `validation/`, `tests/`).
- [x] Add `src/lib/env.ts` with Zod-validated environment variables.
- [x] Pin a compatible Better Auth + Prisma + Node version set (RFC §5.2: Prisma 7, not 8).
- [x] Set up Prisma schema, ordered migrations `001`–`012`, `src/lib/prisma.ts` singleton, seed script, and schema constraint tests.
- [x] Provision Neon PostgreSQL and deploy migrations `001`–`024` (done; the catalogue is copied, no users yet). Docker Compose is still open.
- [ ] Add CI workflow: install from lockfile, lint, typecheck, test, build.
- [x] Base layout / UI shell (storefront header/footer, ADR-013).
- [ ] Verify the sending domain in Resend and set `EMAIL_FROM` (required outside development).
- [ ] Order/shipping emails: trigger `sendEmailNotification()` from Inngest `notification.send` for retries.
- [x] Upstash configured locally; `catalog.search` verified end to end (60 × 200, then 429
      with `Retry-After`; other IPs unaffected).

## Next Steps (M2 — Catalog backend)

- [x] Catalog read APIs + DTO contract (`src/modules/catalog/types.ts`) — share with the UI developer.
- [x] Product page `/shop/[slug]` backed by the catalog; `/shop` cards link to it. (`/toys/[id]` is still Deepti's sample-data page.)
- [ ] Decide with the owner whether the landing page (`/`) should switch from sample data to the catalog.
- [ ] Server-side cart (RFC §6.3) to replace the browser bag (checkout already takes ids/quantities).
- [x] Razorpay test keys and webhook route are in place (`/api/webhooks/razorpay`, failed events retried by a cron, ADR-053). Still to run: a full test-mode payment end to end in the browser.
- [ ] Add a Google Maps key (Places API (New) + Geocoding) and try address search on a phone.
- [x] Delhivery shipment creation from `order.confirmed` (ADR-048/049, dry run by default; still to verify against the sandbox).
- [ ] SMS (waiting on the client): DLT registration (entity, sender ID, approved template), wire 2Factor in
      `providers/sms.ts`, add an SMS `Notification` recorder, then finish `sendOrderConfirmedSms` (see its comment).
- [ ] Run the Inngest dev server locally (`npm run inngest:dev`) and place a test order to watch the email go out;
      verify the sending domain in Resend and set `EMAIL_FROM` for real delivery.
- [x] Shipped / out for delivery / delivered / attempt-failed emails (ADR-050). Cancelled and refund emails are still open.
- [ ] Refund flow for `payment.captured_without_stock` audit entries (paid after the hold expired and sold out).
- [ ] Address book on `/account` (edit/delete/default); COD cancellation before shipping (policy says allowed).
- [ ] Favourites saved to the account (wishlist table, TSE-DB-001 §12) and a "Saved toys" view; today they live on the device.
- [x] Ratings on `/shop` cards (average + count from `Review`).
- [ ] Admin: category and brand CRUD, refunds, customers list. (Products, variants, orders, shipments, coupons, gift packs and the Admins page are done.)
- [x] Image upload via the Cloudinary adapter (ADR-041).
- [ ] Search at scale: stored `searchVector` column (trigger-maintained) + GIN index, once
      EXPLAIN on realistic data shows it's needed. (`pg_trgm` typo tolerance is done, ADR-032.)

## Open Decisions (RFC §17.1 — do not resolve without the owner)

1. ~~Guest checkout allowed, or account required?~~ **Decided 2026-12-05: account required** (ADR-016).
2. ~~Cash on Delivery supported?~~ **Decided 2026-12-05: yes, ₹49 fee, orders up to ₹5,000, stock
   committed at order time; shopper may cancel until it ships** (ADR-016). Cancellation flow not built yet.
3. SMS/WhatsApp needed? (v1.1 already picks Resend + 2Factor; WhatsApp out of scope.)
4. Delhivery B2C account: API access, pickup location, auto-pickup, rate card, Scan Push auth header.
   *Interim shipping rate decided 2026-12-05: free at ₹999+, flat ₹79 below* (ADR-016).
5. Cancellation / return / replacement / refund / damaged-item policies.
6. GST/HSN, invoice numbering and tax rules per category (confirm with accountant).
7. ~~One admin role, or separate inventory/order-support roles?~~ **Decided 2026-12-06: one admin role** (ADR-019).
8. Budget, recovery objectives (RPO/RTO) and initial load-test target. (Hosting already chosen: Vercel.)

---

## Non-Negotiable Rules (from the RFC)

1. **Modular monolith.** One Next.js app; no separate Express API, no microservices (§1).
2. **PostgreSQL is the source of truth** for users, prices, orders, payments, inventory.
   Redis is never authoritative (§4, §7.4, §11).
3. **Inventory invariant:** `0 <= reserved <= onHand`; reservations go ACTIVE → COMMITTED
   or RELEASED exactly once; reserve with a conditional `UPDATE` in a short transaction (§7.4).
4. **Money** is integer paise + currency code. Never floats (§6.5, §7).
5. **Totals are computed on the server.** The browser never supplies prices, totals, roles or stock (§4.3, §8.1).
6. **No external API calls inside a DB transaction** (Razorpay, Delhivery, Cloudinary, Resend, 2Factor) (§7.4, §11.3).
7. **Every Server Action and Route Handler is a public endpoint:** validate with Zod,
   authenticate, authorize, re-check invariants (§5.1, §12).
8. **Proxy (middleware) is not a security boundary.** Check the session at every page/action/data access (§5.2).
9. **Webhooks:** verify signature/token → persist with unique dedupe key → return 2xx → process async idempotently (§6.6, §6.7, §10).
10. **Outbox pattern:** write `OutboxEvent` in the same transaction as the state change that must trigger background work (§5.5).
11. **Order, payment and shipment have separate state machines** with enforced transitions (§6.8, §10.1).
12. **No fulfilment until payment is captured** and stock is committed. Never trust the client redirect (§10.1).
13. **Server Components call services directly.** Never fetch your own API routes (§4.2, §5.1).
14. **Never cache private data** (sessions, carts, addresses, orders, payments, admin) (§5.1, §11.1).
15. **Provider adapters:** provider-specific code lives in `server/providers/`; domain statuses stay provider-neutral (§5.6).
16. **Secrets** stay server-side; never in `NEXT_PUBLIC_*` or Git (§12).

---

## Tech Stack

| Area | Choice | Status |
| --- | --- | --- |
| Framework | Next.js 16.4.6, App Router, Node.js runtime | Installed |
| UI | React 19.3.0, Tailwind CSS 4.3.3 | Installed |
| Components | shadcn/ui (`base-nova` style, Base UI primitives, lucide icons) | Installed |
| Language | TypeScript `strict` | Installed |
| Lint | ESLint 9 + `eslint-config-next` | Installed |
| Auth | Better Auth (Prisma adapter, email/password, admin role) | Planned |
| Database | Neon PostgreSQL + Prisma 7 | Planned |
| Validation | Zod | Planned |
| Cache / rate limit | Upstash Redis | Planned |
| Background jobs | Inngest (not BullMQ on Vercel) | Planned |
| Payments | Razorpay Orders API + Checkout + webhooks | Planned |
| Shipping | Delhivery B2C APIs + Scan Push | Planned |
| Images | Cloudinary | Planned |
| Email / SMS | Resend / 2Factor | Planned |
| Monitoring | Sentry + Vercel + Inngest dashboards | Planned |
| Testing | Unit/integration, Playwright E2E, k6 load | Planned |
| Hosting | Vercel Pro; Docker Compose for local dev only | Planned |
| Package manager | npm | In use |

## Target Project Structure (RFC Appendix A)

```
src/
├── app/
│   ├── (store)/          # public storefront
│   ├── (auth)/           # sign-in, sign-up, reset
│   ├── account/          # profile, addresses, orders
│   ├── admin/            # protected admin
│   └── api/
│       ├── auth/[...all]/            # Better Auth
│       └── webhooks/{razorpay,delhivery}/
├── components/
├── lib/                  # auth.ts, auth-client.ts, prisma.ts, redis.ts, env.ts
├── modules/              # catalog, inventory, cart, checkout, orders, payments, shipping, notifications, admin
├── server/
│   ├── dal/              # server-only data access
│   ├── services/         # business rules
│   ├── providers/        # Razorpay, Delhivery, Resend, 2Factor, Cloudinary
│   └── inngest/          # client, events, functions
├── types/
└── validation/           # Zod schemas
prisma/  tests/{unit,integration,e2e,load}/  compose.yaml  .github/workflows/
```

---

## Decision Log

### ADR-001 — Next.js with TypeScript and the App Router
- **Date:** 2026-12-02 · **Status:** Accepted
- **Decision:** Build on Next.js 16 with TypeScript and the App Router, Node.js runtime.
- **Why:** User request; matches RFC §1 and §5.1.

### ADR-002 — Code in `src/`, `@/*` import alias
- **Date:** 2026-12-02 · **Status:** Accepted
- **Decision:** All application code under `src/`; import with `@/…`.
- **Why:** Matches RFC Appendix A.

### ADR-003 — Tailwind CSS v4 for styling
- **Date:** 2026-12-02 · **Status:** Accepted
- **Decision:** Tailwind v4 via Turbopack.
- **Why:** Scaffold default; the RFC doesn't specify a styling approach.

### ADR-004 — Next.js 16 config flags kept on
- **Date:** 2026-12-02 · **Status:** Accepted
- **Decision:** Keep `cacheComponents`, `partialPrefetching`, `reactCompiler` enabled.
- **Why:** Scaffold defaults. `cacheComponents` affects caching. Read the Next.js 16 docs in
  `node_modules/next/dist/docs/` before writing data-fetching code, and keep RFC §11.1 in
  mind: never cache private data.

### ADR-005 — npm as package manager
- **Date:** 2026-12-02 · **Status:** Accepted
- **Decision:** npm with a committed `package-lock.json`. RFC §12 requires a pinned lockfile.

### ADR-006 — Adopt RFC TSE-SD-001 v1.1 as the governing architecture
- **Date:** 2026-12-02 · **Status:** Accepted
- **Decision:** GrapheneToy is the single-store, India-focused toy e-commerce site described
  in `Toy_Store_Ecommerce_System_Design.md`. Follow its architecture, provider choices,
  invariants and milestones.
- **Why:** Provided by the project owner as the design to follow.

### ADR-007 — shadcn/ui component system on Tailwind v4
- **Date:** 2026-12-02 · **Status:** Accepted
- **Decision:** Use shadcn/ui (CLI v4, `base-nova` preset, neutral base colour, CSS
  variables, lucide icons). Components are copied into `src/components/ui/` and owned by us;
  add more with `npx shadcn@latest add <name>`. Primitives come from `@base-ui/react`,
  not Radix. `cn()` comes from the `cn` package (shadcn's own clsx + tailwind-merge
  replacement), re-exported from `@/lib/utils`.
- **Theme:** colour tokens live in `src/app/globals.css` (`:root` and `.dark`); dark mode is
  class-based (`.dark`). Fonts: Geist via `next/font`, mapped as
  `--font-sans: var(--font-geist-sans)`. That fixes a self-referencing variable the CLI wrote.
- **Also:** `turbopack.root` pinned in `next.config.ts` because a stray parent-folder
  `package-lock.json` confused root detection.
- **Why:** User request. RFC §16 lists "UI shell, design system" under M1 Foundation, and
  §3.3 requires accessible controls, which shadcn/Base UI primitives give us.

### ADR-008 — Full PostgreSQL/Prisma 7 domain schema and ordered migrations (TSE-DB-001)
- **Date:** 2026-12-03 · **Status:** Accepted
- **Decision:** Implemented all baseline models, enums, relations, `onDelete` behaviors,
  and indexes from `Toy_Store_Database_Schema_Design.md` (`TSE-DB-001`) in `prisma/schema.prisma`,
  with ordered incremental SQL migrations `001_auth` through `012_search_and_constraints`,
  development seed (`prisma/seed.ts`), Mermaid ER diagram (`prisma/ERD.md`), and PGlite
  schema integration tests (`tests/integration/database-schema.test.mjs`). Restored
  `User.role` to `String? @default("customer")` to match Better Auth's `admin` plugin
  configuration in `src/lib/auth.ts` (`defaultRole: "customer"`, `adminRoles: ["admin"]`)
  and `src/server/authz.ts`. Policy-gated extensions (`TSE-DB-001` §12: `Coupon`, guest
  cart/checkout, COD, returns/replacements, multi-warehouse, tax/invoicing, reviews,
  wishlist) remain deferred until RFC §17.1 decisions are confirmed.
- **Why:** Matches `TSE-DB-001` §0, §3, §4, §7, §10, §12 and RFC `TSE-SD-001` §5.2, §7.

### ADR-009 — Better Auth: Google OAuth, phone OTP sign-in, last-login-method tracking
- **Date:** 2026-12-03 · **Status:** Accepted
- **Decision:** Added to `src/lib/auth.ts` / `src/lib/auth-client.ts`:
  - `socialProviders.google` (Better Auth core), configured from `GOOGLE_CLIENT_ID` /
    `GOOGLE_CLIENT_SECRET`; omitted entirely (not just disabled) when either is unset, so
    Google sign-in is hidden rather than erroring in environments without credentials.
  - `phoneNumber` plugin for OTP-based phone sign-in. No phone+password mode: verifying
    the OTP is the authentication. Sign-up-on-verification creates the user with a
    temporary email (`<phone>@phone.graphenetoy.invalid`) and no password, per Better
    Auth's documented pattern for phone-only accounts. OTP delivery goes through a new
    `src/server/providers/sms.ts` adapter (console-log in development; throws elsewhere
    until 2Factor — RFC §17.1 item 3 — is wired up), mirroring the existing
    `providers/email.ts` stub.
  - `lastLoginMethod` plugin, cookie-only (`storeInDatabase` left at its `false` default):
    the client reads which method (`email`, `google`, `phone-number`) was used last via
    `authClient.getLastUsedLoginMethod()`. Not persisted on `User`, so no schema impact.
  - Migration `013_phone_number`: adds `User.phoneNumber` (unique, nullable) and
    `User.phoneNumberVerified` (nullable) — required by the `phoneNumber` plugin
    regardless of the cookie-only choice above.
  - Fixed an unrelated pre-existing bug found while regenerating the Prisma client:
    `prisma/schema.prisma` had the entire `Address`…`AuditLog` model block duplicated
    (likely from an interrupted edit in an earlier, uncommitted session). Removed the
    duplicate; `prisma validate` and `npm run test:db` pass again.
- **Why:** User request. SMS/phone auth doesn't reopen RFC §17.1 item 3 (that already
  picked 2Factor for SMS; only WhatsApp is out of scope). Google + phone give customers
  a low-friction mobile-first sign-in alongside email/password (RFC §5.2).

<!--
Template:

### ADR-NNN — Title
- **Date:** YYYY-MM-DD · **Status:** Proposed | Accepted | Superseded by ADR-NNN
- **Decision:** What was decided.
- **Why:** The reason; RFC section; alternatives considered.
-->

### ADR-010 — Adopt the "Playful Precision" design system (`graphenetoy_design_system.md`)
- **Date:** 2026-12-03 · **Status:** Accepted
- **Decision:** All UI follows `graphenetoy_design_system.md`, added by the project owner.
  Implemented as tokens only; no pages built yet:
  - **Fonts** (`next/font/google`, `src/app/layout.tsx`): Wix Madefor Display →
    `font-heading` (and `h1`–`h4`), Instrument Sans → `font-sans` (default), Source Code
    Pro → `font-mono`. These replace Geist / Geist Mono from ADR-007.
  - **Colours:** every light and dark role from the document is a CSS variable
    (`--ds-*`) and a Tailwind colour with the document's name (`bg-surface-container-low`,
    `text-on-surface-variant`, `bg-tertiary`, …). shadcn's semantic tokens are mapped onto
    those roles. `secondary` is Cherry Red as the document defines it, so shadcn's
    `variant="secondary"` button is red. Input borders use `outline` (`#6E7A8A`, 4.4:1),
    not the `#E5D7BC` hairline (1.4:1), so form fields meet the 3:1 non-text contrast rule.
    The document has no dark `success`/`warning`; stand-ins are noted in `globals.css`.
  - **Type scale:** one utility per role (`type-display-lg` … `type-label-sm`,
    `type-mono-md`). Roles with a `-mobile` variant switch at the `md` breakpoint (768px),
    which the document doesn't specify.
  - **Spacing:** named tokens (`p-gutter-md`, `py-section`, `px-page-margin`, `max-w-page`
    = 1280px) on top of Tailwind's 4px scale.
  - **Shapes:** `rounded-sm` 6 / `rounded` 10 / `rounded-md` 12 / `rounded-lg` 16 /
    `rounded-xl` 24px / `rounded-full`. These replace shadcn's calc-based radii.
  - **Elevation/motion:** `shadow-ambient`, `shadow-card-hover`, `ease-standard`,
    `motion-state-change` (120ms), `motion-card-hover` (200ms), `motion-surface-enter`
    (240ms); reduced-motion is respected globally.
- **Not available:** the component sticker sheets the document references
  (`components/button.html`, `card.html`, `chip.html`, `searchbar.html`) are not in the
  repo. Components follow the tokens until those files are added.
- **Why:** Project owner request. Supersedes ADR-007's font choice (Geist).

### ADR-011 — Transactional email through Resend
- **Date:** 2026-12-03 · **Status:** Accepted
- **Decision:** Resend (official `resend` SDK, pinned 6.41.0) sends transactional email,
  as RFC §1/§6.9 planned. Layers:
  - `src/server/providers/email.ts`: the only Resend-specific code. It takes a
    provider-neutral message and returns the provider message id. In development
    without `RESEND_API_KEY` it prints to the console; elsewhere it throws.
    `EMAIL_FROM` is required outside development; development falls back to Resend's
    test sender, which only delivers to the Resend account owner.
  - `src/server/emails/`: table-based, inline-styled HTML + plain-text templates in the
    design-system palette, keyed by a stable `templateKey`. User text is HTML-escaped.
  - `src/server/services/notifications.ts` → `sendEmailNotification()`: sends and records
    a `Notification` row (template, masked recipient, status, Resend id, error code; never
    the body or links). Recording is best-effort and never wraps the provider call in a
    DB transaction (RFC §7.4).
  - Better Auth (`src/lib/auth.ts`): reset links last 1h and verification links 24h, set
    explicitly so the email copy can state them. `sendOnSignIn` resends verification to
    unverified users. `revokeSessionsOnPasswordReset` is on. Phone-only placeholder
    addresses are never emailed. `advanced.backgroundTasks` uses Next's `after()`, so
    auth emails go out after the response: no timing leak about which accounts exist,
    and Vercel keeps the function alive until the send completes.
  - New `/reset-password` page (`noindex`, `no-referrer`, because the URL carries the
    token).
- **Later:** order/shipping notifications should run as Inngest `notification.send` steps
  calling `sendEmailNotification()` with an `idempotencyKey`, so retries never
  double-send.
- **Why:** User request; matches RFC §5.6 provider adapters and §6.9 notification records.

### ADR-012 — API conventions, catalog read APIs, caching and Redis policy
- **Date:** 2026-12-04 · **Status:** Accepted
- **Decision:**
  - **Layering.** `src/modules/<domain>/` holds each domain: `types.ts` (response
    contract, importable by the UI), `schemas.ts` (Zod inputs), `queries.ts` (data
    access), `service.ts` (rules). Route Handlers are thin: rate limit → validate →
    call service → respond. Server Components call the services directly (rule 13).
  - **HTTP contract** (`src/server/api/`): success returns the resource; errors return
    `{ error: { code, message, fields? } }` with stable codes (`VALIDATION_ERROR` 400,
    `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` 409,
    `RATE_LIMITED` 429 + `Retry-After`, `INTERNAL_ERROR` 500). Unexpected errors are logged
    and never leak. `requireApiUser/requireApiAdmin` return 401/403 instead of redirecting.
  - **Accuracy over cache hits.** Listing/search is never cached (near-unique keys; must
    show live stock and prices). Product content, category tree and brands use
    `"use cache"` + `cacheTag` (5 min revalidate, 1h expire) and are invalidated
    immediately (`revalidateTag(tag, { expire: 0 })`) by `revalidateCatalog()` on admin
    edits, so an old price is never served after a change. Stock is always read live and
    merged after the cache. HTTP: products `private, no-store`; categories/brands
    `public, s-maxage=60, stale-while-revalidate=300`.
  - **Listing semantics.** Card price = cheapest active variant (`priceVaries` flags
    "From ₹…"); price filter matches if any active variant is in range; availability =
    `onHand − reserved` (never negative) as `in_stock` / `low_stock` (≤5, with
    `stockLeft`) / `out_of_stock`; draft/archived products, inactive variants, categories
    and brands are excluded; category filters include subcategories; every sort ends
    with `id` so pages are stable; page size ≤48, page ≤200.
  - **Search.** PostgreSQL full-text, prefix matching (`robo` → robot) over a weighted
    document of name (A), brand/category/short description (B), description (C). Input
    is reduced to letters/digits before building the tsquery, and all SQL values are
    bound parameters. The combined document doesn't use migration 012's GIN index; fine
    at this catalogue size, revisit per M2 Next Steps.
  - **Redis (Upstash)** is used only for distributed rate limits now:
    `catalog.search` 60/min/IP, `catalog.read` 240/min/IP, sliding window, 1s timeout,
    fails open. Planned next: login/OTP/password-reset, checkout and coupon limits.
    Not used as a catalogue cache (RFC §5.5/§11.2: only after profiling shows repeated
    expensive reads), and never for stock, orders or payments.
- **Why:** User request ("most accurate data", decide where Redis belongs); RFC §6.3,
  §8, §8.1, §9.1, §11.1, §11.2.

### ADR-013 — Storefront landing page tokens and owner tweaks to the Stitch design
- **Date:** 2026-12-04 · **Status:** Accepted
- **Decision:** The landing page (`src/app/(store)/page.tsx`, `src/components/storefront/`)
  uses the Stitch export's class names (`bg-light-primary`, `font-headline`,
  `text-headline-lg`, `animate-wiggle` …). These are now defined in `globals.css` as
  aliases of the ADR-010 roles, together with the Stitch keyframes and marquee utilities.
  Owner-requested changes from the Stitch export: display and headline-lg weights 700→800,
  headline-md and title-lg 600→700, and tinted card borders one shade darker
  (`*-200`→`*-300`, `amber-300`→`amber-400`). The header profile icon links to `/login`,
  which links on to `/signup`. The scaffold `src/app/page.tsx` was removed because it
  clashed with `(store)/page.tsx` on `/`.
- **Note:** Written as ADR-011 on the `fata-kaccha` branch; renumbered on merge because
  ADR-011/012 were already taken (Resend email, catalog APIs).
- **Why:** Project owner request.

### ADR-014 — `/shop` listing page with URL-driven filters and pagination
- **Date:** 2026-12-04 · **Status:** Accepted
- **Decision:** `src/app/(store)/shop/page.tsx` lists all products. Filter, sort and page
  state live in the URL (`?q=&category=&age=&brand=a,b&price=500-1000&inStock=true&sort=&page=`),
  validated with the catalog Zod schema; invalid values are dropped instead of erroring, and a
  page past the end redirects to the last page. The server renders results through the catalog
  service (live prices/stock); filters update the URL in a React transition so the grid dims
  instead of blanking. Page size 12; numbered pagination is plain links. Shop components live
  in `src/components/shop/` and reuse Deepti's header/footer. `/shop/[slug]` shows one
  product (gallery, variant picker with live price/stock/SKU, highlights, details, more from
  the category); drafts, archived and unknown slugs render not-found. The header's "Shop all"
  highlight is a `current` prop, not `usePathname()`, so dynamic routes stay prerenderable. API gained
  `ageGroup` (overlap of a toy's age range with a band) and cached per-age counts.
  Each card has a cart button: one-option toys go into Deepti's browser-only bag preview
  (keyed by the cheapest variant's id, new `ProductCard.variantId`, quantity capped at
  low-stock `stockLeft`); multi-option toys link to their page ("Choose options"); sold-out
  toys show a disabled button. Once a toy is in the bag the button becomes a `− qty +`
  stepper (a bin at 1; + stops at the cap), and adding no longer opens the bag drawer.
  The server-side cart (RFC §6.3) replaces the preview later.
- **Why:** Project owner request: keep the landing page as designed and add a shop page.

### ADR-015 — `/checkout` review step on top of the browser bag
- **Date:** 2026-12-05 · **Status:** Accepted
- **Decision:** `src/app/(store)/checkout/page.tsx` lets the shopper review the order before
  payment, then suggests more toys ("Little extras under ₹500", "More toys to explore"; live
  catalog, in-stock only, hiding toys already in the bag).
  - The bag (Deepti's preview in `StorefrontProvider`) is now stored in `localStorage`
    (`src/components/storefront/bag-store.ts`, read with `useSyncExternalStore`), so it
    survives navigation and syncs across tabs. Stored data is validated on read.
  - Stored prices are never trusted for totals (rule 5). The review calls the
    `checkBag` Server Action (Zod-validated ≤50 ids, `catalog.read` rate limit), which reads
    `getBagVariants()` live: price, MRP, stock, `maxQty` = min(stock, `MAX_LINE_QTY` 10).
    The page flags price changes, lowers quantities above stock, and marks sold-out,
    unpublished and sample (landing-page) items as not orderable and leaves them out of the total.
  - Shipping shows "Free" at ₹999+ (the storefront's existing promise), otherwise
    "Calculated at payment"; real rates wait on RFC §17.1 #4. "Continue to payment" is
    disabled until Razorpay is wired; account vs guest checkout (§17.1 #1) is not decided here.
  - The bag drawer's "Proceed to checkout" links to `/checkout`.
- **Why:** Project owner request: a page to double-check the order and explore more toys.

### ADR-016 — Checkout: sign-in, saved addresses with Google Maps, Razorpay and COD
- **Date:** 2026-12-05 · **Status:** Accepted
- **Owner decisions (RFC §17.1):** #1 account required at checkout; #2 COD supported with a
  ₹49 fee for orders up to ₹5,000 (subtotal + shipping); #4 interim shipping: free at ₹999+,
  flat ₹79 below, until Delhivery rates are wired. Constants in `src/modules/checkout/constants.ts`.
- **Flow (`/checkout`):** 1 delivery address → 2 payment method (UPI, card, net banking, COD)
  → 3 review items → Place order / Pay. Signed-out shoppers go to `/login?next=/checkout`
  (validated `next`, `src/lib/next-path.ts`; email, phone, Google and sign-up all honour it).
- **Addresses** (`src/modules/addresses/`): Amazon India's fields (country, full name, +91
  mobile, PIN code, flat/building, area/street, landmark, city, state from a fixed list,
  Home/Work/Other, default, delivery instructions) plus lat/lng from the map. Zod-validated
  on the server, owner-scoped, max 20, first one becomes default. Saved to the account
  (`Address`); orders keep an immutable `deliveryAddressSnapshot`.
- **Google Maps** (`src/server/providers/google-maps.ts`): Places API (New) autocomplete +
  place details (one billing session token), Geocoding for "use my current location" and
  PIN code → city/state. Called only from Server Actions behind sign-in and a per-user rate
  limit (`maps.lookup` 90/min), so `GOOGLE_MAPS_API_KEY` never reaches the browser. Without a
  key the search box is hidden and the form works by hand.
- **Orders** (`src/modules/checkout/service.ts`): `placeOrder` re-reads variants/prices and
  the address, prices with the shared `priceOrder` (integer paise), then in one transaction
  creates the order, item snapshots and conditional reservations (`onHand - reserved >= qty`).
  Idempotent: browser attempt key + fingerprint of items/address/method → same order on
  double-click or retry. COD commits stock and confirms in the same transaction (+ outbox
  `order.confirmed`). Online: after commit, create the Razorpay order and a `PaymentAttempt`;
  if Razorpay fails, cancel and release immediately.
- **Payments:** Razorpay Standard Checkout opened with `prefill.method` for the chosen mode.
  `verifyPayment` checks the HMAC against the server-stored Razorpay order id, then fetches
  the payment from Razorpay; `/api/webhooks/razorpay` verifies the raw-body signature,
  dedupes on event id (`WebhookEvent`), answers 200 and processes in `after()`. Both go
  through `applyPaymentState`, which locks the order row: capture commits stock once and
  confirms; duplicates and older events can't regress a capture; amount mismatches are held
  and audited; a payment captured after the hold expired re-takes stock if it's there,
  otherwise the order stays cancelled with a `payment.captured_without_stock` audit entry
  (refund needed).
- **Expiry:** online holds last 15 minutes. `releaseExpiredReservations` runs from the
  Inngest cron `inventory-reservation-expire` (every 5 min) and at the start of each checkout;
  it skips orders with an authorized/captured payment.
- **Schema:** migration `014_checkout`: `PaymentMethod` enum, `Order.paymentMethod`,
  `Order.codFeePaise`, `PaymentAttempt.method`, `Address.deliveryInstructions/latitude/longitude`.
- **Also:** `/checkout/success?order=` (owner only; refreshes itself while a payment settles);
  `/account` lists only placed orders (COD, or online with an authorized/captured payment);
  dev-only verified test shopper in the seed (`DEV_TEST_CUSTOMER`, never in production).
- **Not done:** confirmation email/shipment (outbox dispatcher), refunds, COD cancellation,
  account address book, live Delhivery rates/serviceability, GST split (prices tax-inclusive).
- **Why:** Project owner request; RFC §6.1, §6.5, §6.6, §8, §9.2, §9.3, §10, §12.


### ADR-017 — Product page: carousel, favourites, buy box, details tabs, reviews
- **Date:** 2026-12-05 · **Status:** Accepted
- **Decision:** `/shop/[slug]` follows the owner's product-page design:
  - **Gallery** (`product-gallery.tsx`): carousel with arrows, swipe, arrow keys, dots and
    thumbnails, hover-to-zoom. Toys with one photo show Full / Close-up / Detail views of
    it (as in the design) until more photography is uploaded.
  - **Favourites:** heart on the photo. Stored on the device (`favourites-store.ts`,
    localStorage, synced across tabs) and shared with the landing page's wishlist. Saving
    to the account waits on the wishlist table (TSE-DB-001 §12).
  - **Buy box** (`buy-box.tsx`): live price/stock, option picker, quantity (capped by stock
    and what's already in the bag), Add to cart, and Buy now (puts that quantity in the bag
    and goes to `/checkout`, which prices everything again on the server).
  - **Details tabs:** Play guide, About this toy, What's in the box, Safety & specs. New
    `Product` JSON columns `playSteps`, `boxContents`, `specifications`, `safetyNotes`;
    tabs without data are hidden; specs always include age/category/brand. Deepti's
    illustrative details were seeded for her 8 toys (confirm before launch).
  - **Reviews** (`src/modules/reviews/`, owner request; resolves the reviews item of
    TSE-DB-001 §12): `Review` (1–5 stars, optional headline, 10–2,000 char body, one per
    customer per product, editing replaces it, `PUBLISHED`/`HIDDEN`). Any signed-in customer
    can review; "Verified purchase" when they have a confirmed order containing the product.
    Authors show as first name + last initial. Read live (not cached). Summary (average,
    count, 5→1 histogram that filters), "Top" (verified, then stars, then newest) or
    "Most recent", 5 per page. Writes are rate limited (`reviews.write` 10/10 min).
  - The dev seed adds 8 clearly marked fixture reviews from `.test` accounts; the seed
    refuses to run in production.
- **Why:** Project owner request (Amazon-style product page).

### ADR-018 — Order notifications: outbox → Inngest → email (SMS prepared)
- **Date:** 2026-12-06 · **Status:** Accepted
- **Decision:** When an order is confirmed (COD immediately, online once payment is verified),
  checkout already writes an `OutboxEvent` (`order.confirmed`) in the same transaction.
  - Best effort, right away: after the commit, checkout sends the Inngest event
    `order/confirmed` (event id = `order.confirmed:<orderId>`, so repeats are dropped; 2 s
    timeout so a missing Inngest can't slow checkout).
  - Safety net: the Inngest cron `outbox-dispatch` (every minute) forwards pending outbox rows
    (`src/server/services/outbox.ts`), with backoff (1, 2, 4 … 60 min) and `FAILED` after 10 tries.
  - Handler `order-confirmed-notifications` (5 retries; each step retries alone): send email →
    SMS step → mark the outbox row `PROCESSED`.
  - Email (`order.confirmed` template in `src/server/emails/templates.ts`): order number, items,
    totals, payment line (COD: "keep ₹X ready"), delivery address, link to `/checkout/success`.
    Recorded in `Notification`; skipped if one was already sent, for unconfirmed/cancelled
    orders, and for undeliverable addresses (`*.invalid` phone-only accounts, `*.test`).
  - SMS: `sendOrderConfirmedSms` exists and is called by the handler but returns "skipped" until
    enabled. Its comment lists what's left: DLT registration and approved template, 2Factor in
    `providers/sms.ts`, an SMS `Notification` recorder, then remove the early return.
  - Not included: a store-owner "new order" alert (add an `ORDER_ALERT_EMAIL` step if wanted).
- **Why:** Project owner request (email now, SMS when the client's SMS setup is ready); RFC §5.5,
  §6.9, §10, rule 10.

### ADR-019 — Admin area: one role, Server Actions, audit trail
- **Date:** 2026-12-06 · **Status:** Accepted
- **Owner decision (RFC §17.1 #7):** one `admin` role for everything. The owner first wanted the admin last,
  then started it while the Delhivery account details were still pending.
- **Decision:** `/admin` (Shopify-style sidebar): Dashboard (sales today/7/30 days, 14-day chart, needs-attention
  counts, recent orders, best sellers, payment mix, low stock), Orders (status tabs, search, detail, one forward
  step per status, cancel with reason), Inventory (live sellable stock, adjust or set with a reason), Products
  (create/edit with variants, prices in rupees → paise, photos by link, product-page tabs, publish/archive),
  Reviews (hide/show).
  - Access: the layout calls `requireAdmin()` (non-admins get 404, anonymous go to `/login`), and every page and
    Server Action checks again (`adminAction` → `requireApiAdmin`). Nothing is cached or indexed.
  - Logic lives in `src/modules/admin/` (orders, inventory, products, reviews, dashboard); actions in
    `src/app/admin/actions.ts`, Zod-validated. Each mutation writes an `AuditLog` row in the same transaction.
  - Orders: forward steps only (Confirmed → Processing → Ready to ship → Shipped → Delivered). Cancelling is allowed
    before shipping, needs a reason, restocks committed units (an `order_cancelled` movement), and is refused for
    orders paid online until the refund flow exists. Row-locked, so two admins can't race.
  - Stock: `onHand` can't be set below `reserved`; opening stock of a new option is recorded as a movement.
  - Products: saves variants/images/details in one transaction; variants are deactivated, never deleted (orders
    point at them); every save calls `revalidateCatalog()`.
- **Not included yet:** refunds, shipments (Delhivery), category/brand CRUD, customers list, image upload.
- **Why:** Project owner request.

### ADR-020 — One product page: `/toys/[id]` replaced by `/shop/[slug]`
- **Date:** 2026-12-06 · **Status:** Accepted
- **Decision:** The sample-data toy page (`/toys/[id]`, add-to-bag only) is removed. The
  8 landing-page sample toys use the catalogue slugs as their ids, so every link to a toy
  (curated cards: picture and name; favourites drawer; review wheel) opens `/shop/[slug]`,
  the ADR-017 page with Add to cart + Buy now, live price/stock and reviews.
  `next.config.ts` permanently redirects `/toys/:id` → `/shop/:id` for old links.
  Deleted: `toy-gallery.tsx`, `toy-info-tabs.tsx`, `toy-purchase.tsx` (only that page used
  them). `sample-toy-details.ts` stays: the seed reads it.
- **Bag:** the landing page's "Add" (curated cards, favourites drawer) no longer adds the
  sample id, which checkout refused as a preview toy. `addToBag` now calls the
  `bagItemForProduct` Server Action (`src/app/(store)/bag-actions.ts`: Zod slug,
  `catalog.read` rate limit, read-only), which returns the real variant as a bag item
  (live price, stock cap), sends multi-option toys to their page, or reports sold out.
  Sample-id lines already saved in a browser's bag still show as "Preview toy" at checkout.
- **Why:** Project owner request: one product page that matches `main`'s.

### ADR-021 — `/bestsellers` page, header glimpse, local-weather mood
- **Date:** 2026-12-07 · **Status:** Accepted
- **Decision:** New `/bestsellers` page (`src/app/(store)/bestsellers/`): the falling-cards
  scene with the hanging "Our Bestsellers" ribbon (`bestseller-drop.tsx`), "Drop them again"
  and "Match my weather" controls, then a ranked chart (crown/medals). The header's
  Bestsellers item links there; hovering it opens a mega menu like the others: a podium for the top three (`bestseller-podium.tsx`: steps rise, toys pop up, crown and confetti for #1), then the rest as tiles. All mega menus roll up when the pointer reaches empty panel space. Ranking is
  the landing page's sample toys by review count (switch to catalogue data with the rest of
  the landing page).
- **Weather mood:** `rain` / `winter` / `hot` / `pleasant` (`src/modules/weather/theme.ts`)
  drives an animated backdrop (`weather-backdrop.tsx`: rain + ripples, snow + frost, sun +
  heat haze, clouds + petals) and the ribbon's tag. Server Action `getWeatherMood`
  (Zod, `weather.lookup` 30/min/IP) reads Vercel's coarse IP location headers, or browser
  coordinates only when the shopper taps "Match my weather". Provider adapter
  `src/server/providers/weather.ts` calls Open-Meteo (free, no key) from the server with
  coordinates rounded to 0.1° (~11 km), cached 15 min per area. Nothing is stored or logged.
  No location (e.g. local dev) or provider down: the Indian season by month.
- **Why:** Project owner request.

### ADR-022 — `/gifts`: return gifts and bulk orders (preview pricing)
- **Date:** 2026-12-07 · **Status:** Accepted (pricing display only)
- **Decision:** New `/gifts` page (`gifts-experience.tsx`): hero, a 4-step discount ladder,
  and a quote builder (occasion → toy → quantity) showing bulk price each, regular vs bulk
  total, savings, progress to the next tier and unlocked offers. The header's Gifts item is
  now a mega menu like the others (discount ladder + occasion tiles) and links to `/gifts`.
- **Tiers** (`src/modules/gifting/bulk.ts`, integer paise, rounded down to the rupee):
  10+ 10% (free shipping), 25+ 15% (thank-you tags), 50+ 20% (gift wrapping),
  100+ 25% (priority dispatch + helper). **Placeholders: confirm with the owner.**
- **Not charged yet:** checkout still caps each toy at `MAX_LINE_QTY` (10) and applies no
  discount. Before selling in bulk: owner confirms tiers/offers (and coupon policy,
  TSE-DB-001 §12), the discount moves into server-side `priceOrder` (rule 5), and the line
  cap is raised for bulk orders. The page says so to shoppers.
- **Why:** Project owner request.

### ADR-023 — One font family for body text; no mono font
- **Date:** 2026-12-07 · **Status:** Accepted
- **Decision:** Owner request: no separate monospace font anywhere. `--font-mono` (used by
  `font-mono` and `type-mono-md`) now points to Instrument Sans, and Source Code Pro is no
  longer loaded (`src/app/layout.tsx`). Headings stay Wix Madefor Display. Prices keep
  `tabular-nums`. Overrides the Source Code Pro role in `graphenetoy_design_system.md` (ADR-010).
- **Also:** the sparkle icon (lucide `Sparkles`) is not used: replaced by a star on the
  landing page's "New collection spotlight" and a percent badge on `/gifts`.
- **Why:** Project owner request.

### ADR-024 — Example welcome gift card on `/account` (display only)
- **Date:** 2026-12-07 · **Status:** Accepted (example)
- **Decision:** The account page's Gift cards section shows a holographic "Welcome pack"
  (`src/components/account/holo-gift-pack.tsx`): drag across the top strip to tear it open
  (or press "Or just open it"); the card inside reads 5% off a first order, code `FIRST5`.
  Shown to every signed-in user as an example. **Not redeemable:** there are no coupons yet
  (TSE-DB-001 §12); making it real needs an owner decision, a coupon table and server-side
  pricing in `priceOrder` (rule 5).
- **Why:** Project owner request.

### ADR-025 — Local weather moves from `/bestsellers` to the landing hero
- **Date:** 2026-12-07 · **Status:** Accepted · Partly supersedes ADR-021
- **Decision:** The weather mood (ADR-021: Open-Meteo via `getWeatherMood`, IP location or
  opt-in browser location, season fallback) now dresses the landing page hero's background
  (`hero-weather.tsx`: `HeroWeatherBackdrop` behind the dot grid, `HeroWeatherTag` above the
  headline with "Match my weather"). `/bestsellers` keeps the ribbon, falling cards, "Drop
  them again" and the ranked chart, with no weather. The Server Action moved to
  `src/app/(store)/weather-actions.ts`.
- **Why:** Project owner request.

### ADR-026 — Hero weather scene: condition × season × time of day
- **Date:** 2026-12-07 · **Status:** Accepted · Refines ADR-025
- **Decision:** `WeatherMood` now carries `condition` (clear, partly, overcast, fog, drizzle,
  rain, storm, snow from the WMO code), `season` (Indian: Dec–Jan winter, Feb–Mar spring,
  Apr–Jun summer, Jul–Sep monsoon, Oct–Nov autumn) and the temperature. The browser adds the
  time of day from its own clock (dawn 5–7, day 7–17, dusk 17–19, night) and `sceneFor`
  derives cold (≤14 °C) / hot (≥33 °C). `weather-backdrop.tsx` layers sky tint, sun / low
  sun / moon + stars, clouds, rain / drizzle / storm + lightning / snow / mist, frost and a
  few flakes when cold (so winter + sunny shows the sun with flakes), heat haze when hot,
  fireflies on warm nights, spring petals and autumn leaves. Night stays a light indigo so
  the dark headline text keeps its contrast. The hero's dot grid was removed. Session cache
  key bumped to `graphene:weather:v2`.
- **Why:** Project owner request.

### ADR-027 — Hero shows new arrivals from the catalogue; `/new-arrivals` page
- **Date:** 2026-12-07 · **Status:** Accepted
- **Decision:** The landing hero's five fanned cards are now a random five of the 12 newest
  published toys with a photo, read from the catalogue (`getNewArrivals`: public fields only,
  `"use cache"`, tag `catalog:new-arrivals`, refreshed by `revalidateCatalog` on any product
  save). The pick is made in the browser after hydration (cards hidden until then, so no
  flash). Each card opens `/shop/[slug]`. A "New arrivals" link under the fan opens the new
  `/new-arrivals` page: 24 newest toys with live prices/stock (`listProducts`, sort newest,
  request-time), same cards as `/shop`. The Shop mega menu's "New arrivals" tile points there.
- **Also:** the hero's weather tag and "Match my weather" (browser geolocation) were removed;
  weather now comes from IP location only, with the season as fallback.
- **Why:** Project owner request.

### ADR-028 — Kids' play profiles with age-matched picks
- **Date:** 2026-12-08 · **Status:** Accepted
- **Decision:** `/account` replaces the "Coming soon" block with kids' play profiles: cards showing
  name, date of birth and age, two per row (third kid goes under the first), up to 8 kids,
  edit / remove, and a subtle "Add kid profile" link above the right-hand column.
  - **Age is never stored.** `KidProfile` (migration `016_kid_profiles`) holds only `name` and
    `birthDate` (`DATE`). The age is worked out from the birth date on every read
    (`src/modules/kids/age.ts`, calendar dates as `YYYY-MM-DD`, "today" in Asia/Kolkata), so
    each kid gets a year older on their birthday with no job running. The form shows the
    age live as the date is picked (read-only).
  - No toy recommendations on the account page (owner request). The catalogue already filters
    by a child's age (`listProducts({ age })`) for when ages are used for suggestions elsewhere.
  - Server Actions `saveKidAction` / `deleteKidAction` (`src/app/account/kid-actions.ts`):
    sign-in, `account.kids` rate limit (30/10 min/user), Zod (name ≤40 letters; date real, not
    in the future, age 0–18), owner-scoped writes. Rows cascade-delete with the user.
  - Kept minimal on purpose: children's data, only name and birth date.
- **Not included yet:** using kids' ages for suggestions elsewhere (landing page, product
  page, emails such as birthday reminders).
- **Why:** Project owner request.

### ADR-029 — Kid gender and animated kid characters on the landing page
- **Date:** 2026-12-10 · **Status:** Partly reverted (2026-12-10): the landing-page characters were removed at the owner's request; the `gender` field stays on kid profiles · Extends ADR-028
- **Decision:** Kid profiles gain `gender` (`KidGender` enum `GIRL` / `BOY` / `UNSPECIFIED`, shown as
  Female / Male / Prefer not to say; migration `017_kid_gender`, existing rows default to
  `UNSPECIFIED`). On the landing page's Curated toys age chips, each signed-in shopper's kids
  appear over the chip for their age band (`kid-characters.tsx`, SVG + CSS keyframes in `globals.css`):
  girl character, boy character, or a boy with an army cut for "Prefer not to say".
  - 1 kid in a band: sits on the chip (legs dangling), looks left / right / up, waves with a
    "Hii!" bubble, kicks or giggles, picked at random every ~2–3 s.
  - 2 kids: sit side by side and high-five on a loop.
  - 3+ kids: play hopscotch on top of the chip (up to 6 drawn).
  - Data: Server Action `myKidCharacters` (`src/app/(store)/kid-actions.ts`), called from the browser
    after hydration so the landing page stays static. Returns only first name, gender and age in
    years for the signed-in user (`account.kids.read` 60/min/user); signed out or any error → none.
  - Decorative only (`aria-hidden`); no animation under reduced motion.
- **Why:** Project owner request.

### ADR-030 — "Browse for <kid>" on the landing page
- **Date:** 2026-12-11 · **Status:** Accepted
- **Decision:** Under the Curated toys age chips (right side), signed-in shoppers with kid profiles
  see "Browse for <name>" (one kid) or "Browse for" + a dropdown of names (several). Picking a kid
  selects the age chip for that kid's age today (`browse-for-kid.tsx`). Data from Server Action
  `myKidsForBrowsing` (`src/app/(store)/kid-actions.ts`), called after hydration so the page stays
  static; returns only first name and age band (`account.kids.read` 60/min/user); signed out or
  any error → hidden.
- **Why:** Project owner request.

### ADR-031 — Christmas test theme on the landing page (switchable)
- **Date:** 2026-12-11 · **Status:** Accepted (testing; may be reverted)
- **Decision:** `CHRISTMAS_THEME` in `src/app/(store)/page.tsx` wraps the landing page in
  `.theme-christmas` and renders `ChristmasDecor` + `ChristmasBanner`
  (`src/components/storefront/christmas/`). `src/app/christmas.css` overrides the `--ds-*`
  colour roles inside that wrapper only (red primary, evergreen secondary, gold tertiary, snowy
  surfaces; works because `@theme inline` utilities read `--ds-*` directly), and styles the
  decorations: twinkling lights across the top, swinging bells, snowfall, Santa's sleigh with
  reindeer flying across, a tree and a gift cart (bottom-left, md+), and a "Merry Christmas"
  banner. Decorations are `aria-hidden`, pointer-events-none, server-rendered; reduced motion
  hides snow/sleigh and stops the rest. Everyday colours in `globals.css` are untouched.
- **2026-12-11 update (reverted the same day at the owner's request):** styled after the owner's reference (bedimcode
  `responsive-christmas-website-4`): a paper-cut village scene replaces the top bar
  (`christmas-scene.tsx`: red sky, paper mountains, layered tree with gold star, white/gold houses,
  icy pines, white sleigh silhouette, snowy hills, "Merry Christmas" in Galada), primary red
  `hsl(1 100% 38%)`, Montserrat for all text on the page (next/font, scoped to the wrapper). The
  reference repo has no licence, so none of its SVGs or code are used; the art is drawn from scratch.
- **Revert:** set `CHRISTMAS_THEME = false`; to remove completely, also delete the `christmas.css`
  import, `christmas.css` and the `christmas/` folder.
- **Why:** Project owner request (test).
- **2026-12-11, later (owner request):** Santa's flying sleigh with gifts removed, and the red
  top banner removed. The hero (and the transparent navbar over it) now sits on a red paper-cut
  village backdrop after the reference (`christmas-hero-backdrop.tsx`, passed to `Hero` through a
  new optional `backdrop` prop): sky gradient, clouds, paper mountains, layered tree with gold
  star, houses, icy pines, snowy hills, bells, and a white sleigh silhouette that glides in on
  load and then floats. Primary red is the reference's `hsl(1 100% 38%)`; hero and clear-navbar
  text turn white. Page layout and fonts are unchanged. Nothing is copied from the unlicensed repo.
- **2026-12-11, colours (owner request):** the whole landing page takes its colours from the hero
  backdrop only: reds (primary `#c20500`, secondary `#8e0909`), gold tertiary `#8f6114`, snow/ice
  surfaces (`#d9eaf6` …), dark-red text `#3a0606`. Tailwind's amber/rose/sky/emerald/violet
  scales are remapped inside `.theme-christmas` (gold, red, ice, copper, frost grey) so tinted
  chips and cards follow too; decorations (lights, corner tree, gift cart) use the same palette.
- **2026-12-11, whole site (owner request):** the same colour scheme now covers every page (shop,
  product, account, checkout, auth, admin). `CHRISTMAS_COLORS` in `src/app/layout.tsx` adds
  `.theme-christmas-colors` to `<html>`; `christmas.css` is imported there after `globals.css`.
  It goes on `<html>`, not `<body>`, because the shadcn tokens in `globals.css` (`--background`,
  `--primary`, `--border` …) are declared on `:root` as `var(--ds-*)` and only resolve against
  overrides on that same element. Lights, snow, the hero backdrop and the corner tree/cart stay on
  the landing page only. Revert colours site-wide: `CHRISTMAS_COLORS = false`.
- **2026-12-11, warmer background (owner request):** the icy-blue surfaces read too cool and too
  loud on every page. Surfaces are now a calm, low-saturation warm snow (`#f4efe9` surface,
  `#faf7f3` bright, `#eee7df` container, outline-variant `#ddd1c4`), and the remapped `sky` scale
  is a warm sand instead of ice. Reds and gold are unchanged. Snowflake shadows turned warm brown
  so white flakes still show on the lighter background.
- **2026-12-11, lighter background (owner request):** the warm greige read too beige. Surfaces are
  now off-white with a hint of beige (`#faf8f5` surface, `#fcfaf7` low, `#f4f0ea` container,
  `#ffffff` lowest, outline-variant `#e6ddd3`). A trial calmer red on the Curated toys buttons was
  tried and reverted; primary stays `#c20500`.
- **2026-12-11, green trees (owner request):** every Christmas tree is green: the big hero pine
  (`#2F8F4E` / `#1E6B38`), the two smaller hero pines (`#4FAE72` / `#2E8B57`, were icy white) and
  the corner tree's tiers (`#3FA266`, `#2E8B57`, `#1F6B3F`). Gold star, garland and ornaments
  unchanged; the rest of the backdrop stays red, white and gold.
- **2026-12-11, landing colour mix (owner request):** the landing page is no longer only red: it
  mixes red, green, white, black and gold. Inside `.theme-christmas` (landing only): secondary and
  the button hover state are pine green `#1e6b38`, text is near-black `#161616`, the emerald scale
  is real greens and violet is charcoal (age chips run red/gold/green/sand/black). The play marquee
  (`data-xmas-band="green"`) is a green band with white text; the footer (`data-xmas-band="black"`)
  is black with white text. The hero's back mountains are green, the front ones red. The
  `data-xmas-band` attributes do nothing outside `.theme-christmas`. Other pages keep red/gold.
- **2026-12-11, marquee band (owner request):** the play marquee band is charcoal (`#262626`,
  border `#3a3a3a`, `data-xmas-band="charcoal"`) instead of green, with white text and red/green/gold
  icons; it stays a shade lighter than the black footer.
- **2026-12-11, black marquee, grey buttons (owner request):** the play marquee is solid black
  `#111111` (`data-xmas-band="marquee"`); filled buttons on the landing page (`a`/`button` with
  `bg-light-primary`) are grey `#5a5a5a`, hover `#3a3a3a`. Red remains for links, icons and the hero.
- **2026-12-11, gradient buttons (owner request):** grey buttons reverted; landing buttons are the
  theme red again. Only the Curated toys section's filled buttons (`#featured-toys`, `a`/`button`
  with `bg-light-primary`) get a red-to-green gradient that slides toward green on hover.
- **2026-12-11, marquee shade (owner request):** marquee band `#2e2e2e` (border `#444444`): darker than the earlier charcoal, lighter than black.
- **2026-12-11, free-shipping line (owner request):** `AnnouncementBar` (`data-xmas-bar`) uses the hero's deep red gradient (`#5e0505` to `#a80b0b`) on every page while the Christmas colours are on.

### ADR-032 — Header search: suggestions, fuzzy name and type matching
- **Date:** 2026-12-11 · **Status:** Accepted · Extends ADR-012 (search)
- **Decision:** The header search box (desktop and mobile menu, `search-box.tsx`) now searches the
  real catalogue instead of scrolling to Curated toys.
  - **Typing** (2+ characters, 180 ms debounce) shows a dropdown: up to 3 **types** (categories,
    with their parent) → `/shop?category=`, up to 5 **toys** (photo, type, price) → `/shop/[slug]`,
    and "See all results" → `/shop?q=`. Enter opens the highlighted suggestion, otherwise
    `/shop?q=`. Arrow keys, Escape and outside clicks work; ARIA combobox/listbox. The landing
    grid still filters live from the same `query`, as before.
  - **Fuzzy matching** (PostgreSQL `pg_trgm`, migration `018_fuzzy_search`: extension + trigram
    GIN indexes on `lower(Product.name)` and `lower(Category.name)`). A product matches when the
    existing prefix full-text search matches (name, brand, type, descriptions) **or**, for
    searches of 3+ characters, `word_similarity` with its name is ≥ 0.4 or with its type
    (category, or the category's parent) is ≥ 0.5. So "robt" finds robots and "plushy" finds the
    Plush type. Relevance = `ts_rank` + the best of name similarity, 0.8 × type, 0.7 × parent type.
    Same rules on `/shop?q=`, `GET /api/products?q=` and the suggestions, so they always agree.
  - Server Action `searchSuggestions` (`src/app/(store)/search-actions.ts`): public data only,
    `catalog.search` rate limit per IP (shared with the API), input 2–100 chars; any failure shows
    no suggestions. Not cached (live prices).
  - Thresholds live in `src/modules/catalog/queries.ts` (`NAME_SIMILARITY`, `TYPE_SIMILARITY`,
    `FUZZY_MIN_CHARS`); tune on real data.
- **Why:** Project owner request: finish search, fuzzy by name, and search by type.

### ADR-033 — Bestsellers ranked by sales, rating and review count
- **Date:** 2026-12-11 · **Status:** Accepted · Refines ADR-021 (ranking was review count only)
- **Decision:** The header Bestsellers menu (podium + tiles) and `/bestsellers` (falling cards and
  the chart) rank the landing toys by one score (`src/modules/catalog/bestsellers.ts`):
  `0.5 × sales + 0.3 × rating + 0.2 × reviews`, each 0–1.
  - **Sales:** units in orders created in the last 90 days with status Confirmed → Delivered or
    Return requested (not pending payment, cancelled or returned); log-scaled against the top seller.
  - **Rating:** Bayesian average (10 phantom 4★ reviews), so a lone 5★ can't beat many 4.8★.
  - **Reviews:** published review count, log-scaled against the most-reviewed toy.
  - A signal nobody has yet (e.g. no sales) drops out and the others share its weight.
    Toys with no live reviews keep their sample rating/count. Ties: units, reviews, name.
  - Data: `getBestsellerStats()` (aggregates only, `"use cache"`, tag `catalog:bestsellers`,
    ~5 min lifetime) via Server Action `bestsellerStats` (`catalog.read` rate limit), fetched once
    per page load in the browser (`use-bestsellers.ts`) so the pages stay static; first paint
    uses the sample figures, then re-ranks. Failure → sample figures. The chart shows "· N sold".
  - Weights and window are constants in `bestsellers.ts`; tune with the owner.
- **Why:** Project owner request: bestsellers by most sold, ratings and reviews together.
- **2026-12-11, layout (owner mock-up):** Curated toys header: title left, a "Shop for a kid" pill (kids' initials + "+", menu of names with age band, "Add a kid profile" → `/account`) top right; age chips in one row underneath. One kid: "Shop for <name>".

### ADR-040 — Coupons and offers

- **Decision:** `Coupon` and `CouponRedemption` tables (migrations 019, 020). Shoppers type a code or tap a listed offer in the checkout summary; the account page's Gift cards section lists offers with a Copy button. Rules live in `src/modules/coupons/rules.ts` (pure): percent or flat, optional cap, minimum items subtotal, start/expiry, total and per-shopper limits, first-order-only. The discount comes off the items subtotal; shipping and the COD fee are unchanged (free-shipping threshold still uses the pre-discount subtotal). One coupon per order.
- **Server authority:** the browser sends only a code. `placeOrder` re-prices, re-checks the code, and inside the order transaction locks the coupon row, re-checks, writes a `CouponRedemption` and bumps `usedCount`, so two checkouts can't take the last use. The use is given back (`releaseCoupon`) when the order times out, Razorpay setup fails, a paid order is cancelled for lack of stock, or an admin cancels it. Order stores `discountPaise` and `couponCodeSnapshot`. The code is part of the idempotency fingerprint.
- **Limits:** `coupons.check` rate limit (20 per 10 min per user) on code checks and offer lookups.
- **Seeded (SQL, in migration 019):** FIRST5 (5% off a first order, up to ₹250; backs the welcome card), PLAY100 (₹100 off ₹799+), TOY10 (10% off ₹1,999+, up to ₹400).
- **Not built:** admin screens for creating coupons (use SQL until then), per-category/product coupons, stacking, refunds returning coupon uses. Owner to confirm the policy numbers above.

### ADR-041 — Product photos on Cloudinary

- **Decision:** Admin uploads photos straight from the browser to Cloudinary using a signature made by the `signImageUploadAction` Server Action (admin only; `src/server/providers/cloudinary.ts`, no SDK). `ProductImage` stores Cloudinary's `secure_url` (`imageUrl`), `publicId`, `width` and `height` (columns already existed, no migration). Folder `graphene-toys/products`; JPG/PNG/WebP/AVIF, up to 10 MB each.
- **Delivery:** `images.loaderFile` (`src/lib/image-loader.ts`) makes every `next/image` ask Cloudinary's CDN for `f_auto,q_auto,c_limit,w_<width>`, so our server does no image work. Non-Cloudinary paths (photos still in `/public`) are served as they are, unoptimised.
- **Cleanup:** removing a photo in the product form also deletes it from Cloudinary (best effort). A `publicId` is only stored if the URL is on `res.cloudinary.com`.
- **Env:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (server only). Without them the uploader shows a friendly error and pasting a link still works.
- **Not done:** moving the existing `/images/toys/*` photos to Cloudinary.

### ADR-042 — Cash on Delivery takes a 10% online advance

- **Decision:** Client rule (owner, 2026-12-12): a COD order pays `COD_ADVANCE_PERCENT` = 10% of its total online up front; the rest is collected on delivery. The total still includes shipping and the ₹49 COD fee, and the ₹5,000 cap is unchanged. Advance = max(₹1, ceil(10% of total)). New column `Order.advancePaise` (migration 021); `priceOrder` returns `advancePaise` and `dueOnDeliveryPaise`.
- **Flow:** a COD order now behaves like an online order for its advance: stock reserved, status `PENDING_PAYMENT`, Razorpay order for the advance only (`chargePaise`), confirmed by the existing verify/webhook path, which also handles expiry and release. `paymentMethod` stays `COD`. The shopper sees "Pay ₹X & place order", a pay-now / pay-on-delivery split in the summary, on the success page and in the confirmation email. Admin sees the amount to collect and the advance payment.
- **Without Razorpay:** development places plain COD (no advance) so the flow can be tried without keys; production refuses COD with `SERVICE_UNAVAILABLE`.
- **Open:** whether the ₹49 COD fee should stay now that there is an advance; refunding the advance when a COD order is cancelled or refused on delivery (no refund flow yet, admin cancel of an advance-paid order is blocked until refunds exist); whether the advance is refundable on refusal.

### ADR-043 — Admin bulk product editing and coupon management

- **Bulk edit:** the product list has tick boxes and a toolbar (category, price/MRP, publish, drafts, archive) for the ticked rows or, via "Select all N matching", for every product the current filters show (up to 2,000). Publishing skips toys with no photo, a ₹1 placeholder price, no active option, or still in "Uncategorised", and reports why. Price applies to every option of a toy. One `AuditLog` row per bulk action (`src/modules/admin/bulk.ts`).
- **CSV:** `GET /admin/products/export` (admin only, same filters as the list) downloads one row per option (`sku, name, category, price, mrp, status, description, age_min, age_max, stock`). Import (`importProductsAction`) matches rows by SKU, leaves empty cells alone, validates every row, and first runs as a preview that is rolled back; "Apply" runs it for real. `stock` and `name` are read-only in the file. Cells starting with `= + - @` are escaped on export.
- **Coupons:** `/admin/coupons` lists, creates, edits, pauses/resumes and (if never used) deletes coupons, with uses, discount given away and recent redemptions. Dates are entered in India time. A used code can't be renamed or deleted, only paused, and the usage limit can't go below uses so far. Checkout logic is unchanged (ADR-040).

- **2026-12-11, Curated toys badge and hover (owner request):** the section's photo badge is replaced by the mock-up's gift icon in a gold rounded square. Inside `#featured-toys` nothing turns green on hover: gradient buttons deepen instead of sliding to green, other button hovers are deep red `#8e0909`, heart hover is red.

### ADR-034 — Gradient shopping buttons site-wide; "Buy on Amazon" on every product
- **Date:** 2026-12-12 · **Status:** Accepted · Extends ADR-031
- **Decision:**
  - **Buttons:** the Curated toys red-to-green gradient is now a shared class, `.xmas-cta` (`christmas.css`, active
    under `.theme-christmas-colors`; does nothing when the colours are off). Hovering deepens the colour. Disabled buttons keep their grey.
    Used on `/shop` cards (Add to cart, and Choose options, which is now filled), the filters' "Show N toys", the
    current pagination page, "See all toys", product-page Add to cart, hero Shop now, the mega-menu CTAs, "Meet
    all toys", Gifts CTA, bag-drawer checkout, and the bestsellers chart.
  - **Buy on Amazon** (`src/components/shop/buy-on-amazon.tsx`): on `/shop` and `/new-arrivals` cards, the product page buy
    box, landing Curated toys cards and the `/bestsellers` chart. Products have no stored Amazon listing, so it
    opens an Amazon India search for the toy's name in a new tab (`amazonUrl()`). Swap in a per-product URL
    field (migration + admin form) once the owner has listing links.
  - **`/bestsellers` chart:** each card now has Add to cart (same `addToBag` as the landing page) and Buy on
    Amazon; the name is a stretched link so the whole card still opens the toy. "Shop every toy" is a button.
    The falling-cards scene is unchanged.
- **Why:** Project owner request.
- **2026-12-12, later (owner request):** Buy on Amazon is white (grey border, dark text) so it reads on every card.
  Header mega menus (Shop all, Ages, Categories, Bestsellers, Gifts) are now only as tall as their content, with a
  rounded shadow edge; the page below is dimmed and blurred (overlay portalled to `<body>`, since the header's
  backdrop blur would block it). Moving the pointer off the panel onto that overlay rolls the menu up.
  Supersedes ADR-021's "panel covers the page / closes on empty panel space".

### ADR-035 — Bulk checkout; mixed gift orders; Ages/Categories go to landing sections
- **Date:** 2026-12-12 · **Status:** Accepted · Supersedes ADR-022's "display only" pricing
- **Bulk checkout (owner request):** checkout now charges the ADR-022 tiers. The tier comes from the **total number
  of toys in the order, any mix** (10+ 10%, 25+ 15%, 50+ 20%, 100+ 25%). `priceOrder` (server and browser share it)
  prices every line at the tier's bulk unit price (`bulkUnitPaise`, rounded down to the rupee) and returns
  `discountPaise`, `merchandisePaise`, `units`, `bulkTier`; any tier ships free; COD limit and free-shipping
  threshold use the discounted amount. `placeOrder` stores it in `Order.discountPaise` (column already existed, no
  migration); order items keep the regular unit price. Shown on checkout ("Bulk discount · <tier>", plus "Add N more
  toys for X% off" when within 5), success page, admin order page and the order-confirmed email.
  - `MAX_LINE_QTY` 10 → 500 (bag, product page, checkout schema); stock is still the real cap. Bag storage cap follows it.
  - Other tier perks (tags, wrapping, priority dispatch) are fulfilled by hand; not tracked on the order yet.
  - Applies to every order with 10+ toys, not only ones started on `/gifts`. Tiers still need the owner's final numbers.
- **`/gifts` builder:** pick any number of toys, each with its own quantity (type or step); occasion chips and the
  ladder spread a total across the picked toys. Summary lists the mix, tier, discount, shipping and total from
  `priceOrder`. "Bulk checkout" adds the mix to the bag and opens `/checkout`; "Add all to bag" opens the bag. Every
  toy has Buy on Amazon. `addToBag(id, { quantity, openBag, silent })` now takes a quantity and returns whether it added.
- **Bestsellers falling cards:** each card has Add to cart (icon) and an Amazon button; name is a stretched link.
- **Navbar:** Ages → `/#featured-toys` (age chips), Categories → `/#toy-categories` ("Explore by toy type",
  re-added to the landing page after Curated toys). Shop all on `/shop` is underlined with no hover menu, like
  Bestsellers and Gifts. On the landing page, while Curated toys / toy types is on screen (IntersectionObserver,
  middle 30% of the viewport), Ages / Categories are underlined and open no hover menu.
- **Why:** Project owner request.

### ADR-036 — Christmas on every page; free-shipping bar removed
- **Date:** 2026-12-12 · **Status:** Accepted · Extends ADR-031
- **Decision (owner request):**
  - Every page with the site header except the landing page (shop, product, new arrivals, bestsellers, gifts,
    account, checkout, success) gets, from `SiteHeader` itself (`!transparent`): a short red band under the navbar
    (`ChristmasPageBand`: the hero sky's gradient, `.xmas-band`, 96px / 128px md+, twinkling gold and white dots,
    green paper-cut pines at both ends, snowy ground fading into the page, "Merry Christmas ✦ Happy gifting"),
    the same snowfall as the landing page, and the corner tree + gift cart (md+). Decorative, `aria-hidden`,
    no pointer events; reduced motion hides snow and stops the rest.
  - Switch: `CHRISTMAS_PAGES` in `src/components/storefront/christmas/christmas-decor.tsx`.
  - `AnnouncementBar` (free shipping line) removed from every page, and its `data-xmas-bar` style. Free shipping
    is still shown at checkout.
- **Why:** Project owner request.
- **2026-12-12, later (owner request):** on those pages the navbar is see-through over the band, like the landing
  page (white text/icons at the top, `data-xmas-sky` + `data-sky-clear`; frosted glass and dark text once scrolled).
  The band starts at the very top (pulled up by `--site-header-h`), is header height + 56px (80px md+), has no
  text, and its green pines rise up behind the navbar at both ends.
- **2026-12-12, trees lower (owner request):** pines were covering the navbar. Now at most 84/160 of the band
  (they stop below the navbar's content), and the band is header height + 88px (120px md+).
- **2026-12-12, sleigh timing (owner request, ADR-031 hero):** Santa's sleigh stays hidden until the hero
  headline's three words finish rolling (the last reel sets `data-words-rolled` on the hero section), then glides in
  over 5.5s (was 2.6s) and floats on a 7s cycle (was 4.5s). Reduced motion: shown in place.
- **2026-12-12, bestsellers cards (owner request, ADR-034):** the `/bestsellers` chart now uses the landing page's
  Curated toys card (`ProductCard`, exported from `featured-toys.tsx`: favourites heart, rating, Add, Buy on Amazon),
  with the rank medal on its corner. The chart no longer shows "· N sold". The falling cards get the same heart.
- **2026-12-12, phones (owner request, ADR-036):** the band's pines are two SVGs pinned to the left and right
  edges (`meet`), so phones show them; the single cropped (`slice`) SVG had cut them off.
- **2026-12-12, `/bestsellers` on phones (owner request, ADR-021/033):** below `lg` (1024px) the falling-cards
  scene is not mounted (and "Drop them again" is hidden); the header menu's podium (`BestsellerPodium`: steps rise,
  toys pop up 3rd → 2nd → 1st, crown and confetti) shows instead. Laptops unchanged. The chart below is the same.
- **2026-12-12, hydration fix:** snow and the band's twinkles render only in the browser after hydration
  (`AfterHydration`, `christmas/after-hydration.tsx`); `rand()` is an integer hash. Server HTML has no snow, so it
  can never mismatch. Decorative and `aria-hidden`, so nothing is lost for SEO or screen readers.
- **2026-12-12, shop cards (owner request, ADR-014/034):** `ShopProductCard` (`/shop`, `/new-arrivals`, checkout extras,
  "more like this") now looks like the Curated toys card: rounded card, photo with a favourites heart
  (`card-favourite-button.tsx`, saved under the product id with its details, same as the product page heart), age +
  rating, name, description, price beside a compact Add / Options / stepper (`AddToCartButton compact`; full width
  under the price on phones), then Buy on Amazon. `listProducts` adds `rating` (published reviews: average to one
  decimal + count, one grouped query per page); cards without reviews show the brand. Resolves the M2 item
  "Ratings on `/shop` cards".

### ADR-037 — Welcome gift pack: reseal animation, reopen by swipe or drag
- **Date:** 2026-12-12 · **Status:** Accepted · Extends ADR-024
- **Fix:** "Pack it up again" did nothing because the dropped-away (invisible) pack body still covered the buttons;
  it no longer takes pointer events once opened.
- **Reseal (owner request):** plays the opening backwards (pack rises back, card lifts and slides in, flap springs
  back on), then a shine sweeps across, the pack squishes and a gold ★ seal stamps onto the strip (~2s). The pack
  can then be torn open again by swiping (touch) or dragging (mouse); the strip says "Swipe" on touch screens
  (`pointer-coarse`). The seal tears off with the flap. Reduced motion: instant.
- **Why:** Project owner request.
- **2026-12-12, bigger pines on phones (owner request, ADR-036):** below `md` each side shows only its four outermost
  pines in a narrower viewBox (240 wide instead of 360), so they draw about 1.5× bigger. Tablets/laptops unchanged.

### ADR-038 — Gift packing at checkout
- **Date:** 2026-12-13 · **Status:** Accepted (placeholder prices: confirm with the owner)
- **Decision (owner request):** `/checkout` has a "Make it a gift" switch under Review items (`gift-pack-section.tsx`).
  When on, the whole order is packed as one gift pack. The shopper picks a gift box (required: kraft, festive red &
  gold, keepsake chest), and optionally a carry bag (paper, jute, fabric tote), shredded filler (free, 4 colours),
  chocolates (mini, assorted, sugar-free), stickers (sheet, book, puffy), any number of extras (greeting card free,
  name tag, balloons, confetti, bubble wand, mini crayons, temporary tattoos), a message (≤200 chars) and "Hide prices
  in the box" (on by default).
  - Options and prices live only in `src/modules/checkout/gift-pack.ts`. The browser sends option ids, the message and
    the flag (`placeOrderSchema.giftPack`, Zod enums); the server prices them again (rule 5). `priceOrder` takes the
    gift-pack price as a third argument: added to the total and to the COD limit, not bulk-discounted, not counted
    toward free shipping. The gift pack is part of the idempotency fingerprint.
  - Migration `019_gift_pack`: `Order.giftPackPaise` (≥0) and `Order.giftPackSnapshot` (JSON: items with group,
    label and price, message, hidePrices, total) so packers see exactly what was bought.
  - Shown in the checkout summary ("Gift pack"), on `/checkout/success`, on the admin order page (a "Gift pack" card
    with the packing list, message and the no-prices instruction) and in the order-confirmed email.
  - Gift items are not stock-tracked; they are packed by hand. Chocolates are food: confirm FSSAI/packaging rules
    and summer heat handling with the owner before selling them.
- **Why:** Project owner request.
- **2026-12-13, quantities (owner request):** every gift option (boxes included) has its own quantity (Add, then − n + or type, 0–200). At least one box is required; with 2+ boxes an optional "how to split" note (≤300 chars) appears. The browser sends `{ id, quantity }[]` (option ids are now unique across groups: `box-*`, `bag-*`, `shred-*`, `choc-*`, `stk-*`, `x-*`); the snapshot stores unit price, quantity and line total per item, plus the note. Admin order page shows `× qty` per line and the split note.

### ADR-039 — Dark theme for the whole site
- **Date:** 2026-12-13 · **Status:** Accepted
- **Decision (owner request):** My account has an "Appearance" section (`appearance-settings.tsx`, also in the
  account nav): Light, Dark or Match my device. Default is Light (the site was designed light first).
  - **Saved on the device** (`localStorage` key `graphene:theme`), not on the account, so it works signed out
    and needs no migration. Applied as `<html class="dark">` by an inline `<head>` script
    (`src/components/theme/theme-script.ts`) before the first paint, so there is no flash; it follows the
    device setting live for "Match my device" and syncs other tabs. `<html>` has `suppressHydrationWarning`
    because that script changes its class before React loads. `useTheme()` / `setTheme()` in `theme.ts`.
  - **Colours** (`src/app/dark.css`, imported last in the root layout): everyday dark roles were already in
    `globals.css` (`.dark`, ADR-010). New: dark Christmas roles (`.dark.theme-christmas-colors`: warm near-black
    surfaces, same reds and gold) and the landing mix (`.dark .theme-christmas`). Tailwind palettes used for
    tints (amber, rose, sky, emerald, violet …) are mirrored in dark: shades 50–300 become dark tints, 400–600
    stay as fills, 700–950 become light text shades; generated by `scripts/gen-dark-palettes.mjs`.
    `bg-white` cards follow the surface (decorations marked `aria-hidden` stay white). The red hero, the
    Christmas band and the black footer are unchanged.
- **Why:** Project owner request.
- **2026-12-13, backgrounds (owner request):** dark backgrounds are a warm "Christmas night" cocoa-charcoal (page `#15110f`, cards `#1e1916`, panels `#241e1b`, raised `#2d2622`; text `#f5ece6`), lighter as they rise so cards look lifted. Fixed the landing page staying light: its `.theme-christmas` wrapper re-declares the light surfaces and palettes, so `.dark .theme-christmas` now repeats every dark role and palette. Hero snow hills and the page band's ground become moonlit snow; the red hero keeps its light headline chips (`.dark .theme-christmas .sky-scope`).
- **2026-12-13, Santa and search (owner request, ADR-031/032):** the hero's white sleigh silhouette is now a colourful Santa (red coat, white beard, hat, belt) in a red-and-gold sleigh with three wrapped presents, pulled by two brown reindeer (Rudolph's red nose leads), placed beside the headline clear of the bells. The desktop header search rests compact (128px, 288px on 2xl) and widens to 26rem over the menu while focused, so the menu is never pushed off the row.

> **Merge note (2026-12-13):** Deepti's `main` (PR #7, #8) was merged except the parts that conflict with coupons (ADR-040) and the COD advance (ADR-042): ADR-035 bulk-order tiers and ADR-038 gift packing are **documented above but not wired into checkout yet**. Her `019_gift_pack` migration, the `priceOrder` / `placeOrder` / email / admin-order changes for them, and `gifts-experience.tsx` were left out. `gift-pack.ts`, `gift-pack-section.tsx` and `gifting/bulk.ts` are present but unused. Both features discount or add to the same order totals as coupons, so they need one combined pricing design (bulk discount + coupon + gift pack + COD advance) before being merged.

### ADR-044 — Admin team page

- **Decision:** `/admin/admins` lists the admins and lets an admin add another by the email of an existing account, or remove one. Adding sets `user.role = "admin"` (Better Auth admin plugin); removing sets it back to `"customer"` (the shopper account stays). Only a verified, un-banned account can be promoted. An admin can't remove themselves, and the last admin can't be removed (rows locked in the transaction). Both write an `AuditLog` row. There is still one admin role with full access (ADR-019); there is no invite-by-email for people who have no account yet (they sign up first).

### ADR-045 — Admin UI on shadcn components

- **Decision:** The admin area uses the project's shadcn/ui setup (style `base-nova`, tokens mapped to the design system in `globals.css`, so light and dark both work). Added `card`, `badge`, `table`, `skeleton`, `chart` (Recharts), `avatar`, `tooltip` and `dropdown-menu` under `src/components/ui/`. The shared admin helpers in `components/admin/ui.tsx` (`Card`, `Badge`, `Table`, `buttonClass`) are now thin wrappers over them, so every admin page picked up the new look without per-page changes. The dashboard has icon stat cards, a shadcn bar chart, a Table of recent orders, a skeleton loading state and friendly empty states; the sidebar has grouped navigation and an avatar menu (view store, sign out).

### ADR-046 — Ratings count verified purchases only

- **Decision:** Any signed-in shopper can still write a review (ADR-017), but the star average, the rating breakdown, the card ratings on `/shop` and the bestseller ranking are made from **verified-purchase reviews only** (an order of that toy, confirmed or later). Unverified reviews are still listed on the product page, labelled "Not a verified purchase", with a note that they aren't in the rating. `RatingSummary` gains `unverified`. Same approach as Amazon / Flipkart. Why: a rating can't be pushed up or down by accounts that never bought the toy.
- **Next:** a "How was it?" email a week after delivery with a one-tap review link, once shipments and the delivered status exist (Delhivery work).

### ADR-047 — Landing: category cards open the shop; sections on bordered bands

- **Decision:** "Explore by toy type" (`components/storefront/toy-categories.tsx`, a server component) shows the store's real top-level categories with live toy counts (up to 9, most toys first, "Uncategorised" hidden). Each card links to `/shop?category=<slug>`, so it opens Shop all already filtered, instead of reshuffling the curated strip. While fewer than 3 categories have published toys it lists the categories without counts (so a half-filled shop isn't a single card). The old client-side `ToyCategories` and its sample categories were removed.
- **Bands:** the landing sections now sit on alternating full-width bands (white, cream with a dot pattern, white, rose) with a 3px line between them (`Band` in `(store)/page.tsx`). The hero fan is topped up with sample photos when fewer than 5 toys are published.

### ADR-048 — Delhivery shipment creation, dry run first

- **Decision:** A **Shipping** card on the admin order page (`/admin/orders/[id]`) has a "Create shipment" button, available once the order is Ready to ship. `DELHIVERY_DRY_RUN` (default on; only the exact value `"false"` goes live) makes it build the Delhivery request (`modules/shipping/payload.ts`, a pure function), check the PIN code with Delhivery (read-only; COD orders need `cod: Y`), and show the request, with nothing sent or saved except an audit row that carries no customer details. With `"false"` it claims the order with a placeholder `Shipment` row under a row lock (so a double click can't book two parcels), calls `POST /api/cmu/create.json` outside any transaction, then saves the AWB and fetches the label link (best effort). A failed booking marks the placeholder `CANCELLED` and can be retried.
- **COD:** `payment_mode` is `COD` with `cod_amount` = total minus the online advance (ADR-042); a fully paid order goes as `Prepaid`.
- **Parcel size:** one default (`DELHIVERY_DEFAULT_WEIGHT_G`, `_LENGTH_CM`, `_WIDTH_CM`, `_HEIGHT_CM`) until products carry their own weight.
- **Not built / unverified:** the field names and label endpoint follow Delhivery's documented format but must be checked against the API Platform sandbox before the first live shipment; pickup requests, cancelling a shipment, tracking sync (cron + Scan Push webhook route), automatic creation, shipped/delivered emails and updating the order status from tracking.

### ADR-049 — Shipments are created automatically when an order is confirmed

- **Decision:** The `order-confirmed-notifications` Inngest function gets a last step, `create-shipment` (`server/services/order-shipments.ts`), after the email, SMS and outbox steps, so a Delhivery problem never holds back the customer's email. It runs `createShipmentForOrder` (ADR-048) with no admin (`automatic: true` in the audit row). The dry-run switch still applies, so with the defaults nothing is sent. `DELHIVERY_AUTO_CREATE="false"` turns it off (the admin button stays). A shipment can be created from Confirmed until the order ships (`SHIPPABLE_STATUSES`).
- **Outcomes:** `created` / `dry_run`; `skipped` (auto off, or the order already has a shipment, so retried events are harmless); `needs_attention` (a bad address or phone, a PIN code Delhivery doesn't serve: written to the order's history as `shipment.auto_failed` and **not** retried); a temporary failure (Delhivery unreachable) throws so Inngest retries, and the placeholder row makes a retry safe.
- **Guard:** an order that has a booked AWB can't be cancelled in admin until its Delhivery shipment is cancelled in the Delhivery panel (cancel-shipment isn't built yet).

### ADR-050 — Shipment tracking, pickup and customer updates

- **Tracking sync:** the Inngest job `shipment-tracking-sync` (every 15 minutes) reads Delhivery's tracking for every open parcel (`modules/shipping/tracking.ts`, up to 50 AWBs per request) and the Scan Push webhook `POST /api/webhooks/delhivery` (shared-secret header, then the same code) feeds it too. `tracking-map.ts` (pure, tested with recorded-style responses) turns Delhivery's words into our `ShipmentStatus` (e.g. "Dispatched" = out for delivery, "Pending" = delivery attempted) and a clean event timeline; scans are stored once each (`ShipmentEvent.dedupeKey`). A finished parcel (delivered / returned / cancelled) never changes again.
- **Orders follow the parcel:** picked up → order Shipped, delivered → Delivered (audit rows with no actor); a return to origin writes `shipment.rto` for an admin. Migration `022` adds `expectedDeliveryAt`, `lastLocation`, `lastEventAt` and the WhatsApp channel.
- **Messages:** at each milestone (shipped, out for delivery, delivered, delivery attempt failed) the customer gets an email (`shipment.*` templates) and, once switched on, a WhatsApp message (`providers/whatsapp.ts`, Meta Cloud API templates; off by default via `WHATSAPP_ENABLED`; the client must provide a business account, approved templates and customer opt-in). Each milestone is sent once; failures are logged, never stop the sync.
- **Pickup:** `/admin/shipments` has one "Request pickup" for every booked parcel still at the warehouse (`POST /fm/request/new/`), dry-run by default like shipment creation; it records a `PickupRequest`, links the parcels and marks them Pickup scheduled.
- **Customer page:** `/account/orders/[orderNumber]` (owner only): progress bar (placed, packed, shipped, out for delivery, delivered), courier scans grouped by day, expected delivery, COD amount to keep ready, delivery address; linked from "Track order" in My account and from every email.
- **Admin:** Shipments page (Needs pickup / On the way / Problems / Delivered), tracking history and "Refresh tracking" on each order.
- **Not verified:** Delhivery's tracking, scan wording and pickup request field names are written from its documented format and must be confirmed against a real AWB and the sandbox before going live.

### ADR-051 — Gift packing backend: priced and stocked from the database

- **Decision (owner: prices are real, items are stocked, admin controls stock):** Gift options now live in the `GiftOption` table (migration `023_gift_pack_stock`, seeded with the 23 starting options from ADR-038) instead of code. `src/modules/checkout/gift-pack.ts` keeps only the group headings, types, the input schema and price helpers. The admin edits them at `/admin/gift-packs`: name, description, emoji, price, "count stock" with units on hand, and shown/hidden, plus "Add an option". Every change writes an `AuditLog` row. Options are hidden, never deleted (orders point at them).
- **Checkout:** the "Make it a gift" section is now shown (it was written in ADR-038 but never rendered here). The server page reads `listGiftOptions()`; sold-out options say "Sold out", low ones "Only N left". The browser sends ids, quantities, message, note and the hide-prices flag (`placeOrderSchema.giftPack`); `resolveGiftPack` prices them from the database and rejects unknown or paused options, no box, and quantities beyond stock. `priceOrder` takes the gift price as a fifth argument: added to the total and to the ₹5,000 COD limit and the 10% COD advance, not discounted by coupons, not counted for free shipping. The selection is part of the idempotency fingerprint.
- **Stock** mirrors toy stock (rule 3). `OrderGiftItem` rows hold `ACTIVE` → `COMMITTED` or `RELEASED`: reserved with a conditional UPDATE when the order is placed, sold when it is confirmed, released on timeout or failed payment set-up, put back on shelf when an admin cancels, re-taken (all or nothing) when payment arrives after the hold expired. Options with "count stock" off are never counted (the line records `tracked` at order time, so flipping the switch mid-order is safe).
- **Order data:** `Order.giftPackPaise` (part of `totalPaise`) and `Order.giftPackSnapshot` (what was bought, unit prices, message, note, hide-prices) are shown on the admin order page ("Gift pack: pack this by hand"), the success page and the confirmation email. The columns are named as in Deepti's ADR-038 migration `019_gift_pack`, which is not applied here (ours is `023`).
- **Not done:** the customer order-tracking page and shipment emails don't list the gift pack; no stock-movement history table (the audit log has price and stock changes); GST on the pack (prices are tax-inclusive like everything else); refund of the gift pack on cancel follows the general refund work. Chocolates are food: confirm FSSAI and heat handling with the owner.
- **Tested:** pricing, rejection rules and the whole stock life cycle (reserve, race for the last units, commit, restock, release, late-payment re-take, idempotence) with a script against the local database; type-check and lint pass. Not yet clicked through in a browser.
- **2026-12-17, lock order (deadlock fix):** every transaction that locks several stock rows now walks them in one fixed order: toys by id, then gift options by id, in placing, confirming, releasing, re-taking and admin cancel (`src/lib/lock-order.ts`). Plain code-point order, done in code, and `COLLATE "C"` in the raw `FOR UPDATE` queries, so it doesn't depend on the database's collation. Before, the order was whatever the database returned, and confirming took gift stock before toys while placing took toys first. Stress-tested with 24 simultaneous orders whose toys and gift items were listed in opposite orders: no deadlocks, stock exact.

### ADR-052 — Amazon ASIN on products; "Buy on Amazon" opens the listing

- **Decision:** `Product.amazonAsin` (nullable, migration `024_amazon_asin`; a CHECK keeps it to 10 capital letters or digits; indexed, **not** unique because a few items share one Amazon listing). Filled from the client's stock sheet by item code: 468 of 543 items have one, 75 don't. The "Buy on Amazon" button (`buy-on-amazon.tsx`) opens `amazon.in/dp/<ASIN>` when the toy has one and an Amazon search by name when it doesn't. The landing page's sample toys and the bestsellers falling cards still search by name (they carry no ASIN).
- **Admin:** an "Amazon ASIN" field on the product form (upper-cased, validated); an `asin` column in the product CSV export and import (a blank cell leaves the value alone, a wrong one is reported per row).
- **Data check needed:** five ASINs are used by two items each. Four pairs look like the same listing under two item codes (Lamborghini, Water Book, Whistle Dino / cool run dino, Suction Foam Bullet's). One pair is wrong in the sheet: ITM0373 *1:32 Range Rover White* and ITM0398 *Musical Rabbit pink* share B0H6FGSC12. Ask the client which is right.
- **Later:** the same field is the key for an Amazon catalogue import by ASIN (needs the client's SP-API credentials).

### ADR-053 — Code-review fixes (2026-12-21)

- **Checkout retry:** `placeOrder` first cancels the shopper's own unpaid orders (`cancelOwnPendingOrders`: releases their stock and coupon use), so switching UPI to card, or a failed payment, never blocks the retry. Orders with an authorized or captured payment are never touched.
- **Late payment keeps its coupon:** when a payment arrives after the hold expired, `captureStock` re-takes the stock and `reinstateCoupon` takes the coupon use again (even if the limit has filled meanwhile: a paid order is honoured).
- **Webhooks:** processing moved to `modules/checkout/webhooks.ts`. The route saves the event, answers 200 and processes it after. A failed event is retried by the Inngest cron `razorpay-webhook-reconcile` every 5 minutes for 24 hours (also events stuck ACCEPTED/PROCESSING for 5+ minutes), because Razorpay does not redeliver after a 200. The duplicate branch of the route also re-processes a FAILED event.
- **Delhivery booking:** only a clear refusal (an HTTP 4xx, or a "not created" reply: `DelhiveryError.definite`) cancels the placeholder. A timeout, dropped connection, 5xx or unreadable reply, and a "duplicate order" reply, first look the parcel up by our order number (`findAwbByReference`, `ref_ids`): found means the AWB is used, not found means it is safe to cancel and retry, can't tell means the placeholder stays, `shipment.unconfirmed` is written and the order needs a person (no automatic retry). The reference-lookup reply format is unverified against the real API; if it isn't understood the code takes the safe "can't tell" path.
- **Coupons at checkout:** offer lookups have their own, looser limit (`coupons.offers`, 60 per 10 minutes). Re-checks of the applied code are debounced (500 ms) and the coupon stays applied when the re-check is throttled or fails temporarily (`couponStaysOnError`).
- **Prices:** a price of ₹0 is rejected by the product form, the bulk price action and the CSV import.
- **Rate limits:** `enforceRateLimit(..., { failClosed: true })` refuses in production when Redis is missing or failing. Used for `checkout.place`, `checkout.verify` and `coupons.check`.
- **CSV SKUs** are matched ignoring case. **Cloudinary ids** are stored only when they match the photo's URL and sit under `graphene-toys/products/` (`lib/cloudinary-id.ts`), so removing a photo can't delete another file.
- **Also (2026-12-21):** the single Publish button and the product form's "Published" status now apply the same checks as bulk publishing (an active option, a real price above the ₹1 placeholder, a photo, a category) through `modules/admin/publish-readiness.ts`; a refused save rolls back entirely. `npm run test:db` was failing because its expected-migration list stopped at `018`; it now lists `001`–`024` and has a test for the gift-stock, gift-item and ASIN constraints. `npm run test:review` runs the review-fix tests against a local database (they refuse any other).
- **2026-12-22, Vercel deployments:** `BETTER_AUTH_URL` may be left unset on Vercel: `getEnv()` falls back to the deployment's own address (`VERCEL_URL`, or the production domain for production), and Better Auth trusts the deployment, branch and production addresses (`trustedSiteOrigins` in `lib/auth.ts`). An explicit `BETTER_AUTH_URL` always wins (custom domain). Remember: in production `EMAIL_FROM` is required, Upstash must be set (checkout and coupon limits fail closed, ADR-053), and the Razorpay webhook, Google OAuth redirect and Inngest app sync need the deployment's address.


### ADR-054 — SEO and answer-engine optimisation (2026-12-23)

- **Metadata:** the root layout sets `metadataBase` (from `BETTER_AUTH_URL`), a real default title and description, Open Graph/Twitter defaults, theme colour and `en_IN`; every public page has its own title, description and canonical. `/shop` is indexable on its own and per category (`/shop?category=x`, own title); any search, sort, filter or page URL is `noindex, follow` and canonical to `/shop`. Login, signup, account, checkout and admin are `noindex`.
- **Crawling:** `app/robots.ts` (blocks private areas, APIs and facet URLs), `app/sitemap.ts` (pages, categories with toys, every listed toy with `lastModified`), `app/llms.txt` (plain-text guide for AI assistants, built from the live catalogue and the bulk tiers).
- **Structured data (`components/seo/json-ld.tsx`):** Organization and WebSite (with sitemap-style search box) on every page; Product with Offer/AggregateOffer, availability, audience age and AggregateRating (verified purchases only, ADR-046) and BreadcrumbList on each toy page.
- **Helpers:** `lib/seo.ts` (server only: `siteOrigin()`, `absoluteUrl()`, site name and description); `lib/site.ts` keeps the support contacts.
- **Images:** `images.deviceSizes`/`imageSizes` trimmed so each `<img>` carries a short srcset.
- **Needs the owner:** a real production domain in `BETTER_AUTH_URL`; social profile links for the Organization `sameAs`; a 1200×630 social card image (the logo is used for now); return policy for `hasMerchantReturnPolicy` once decided (§17.1 #5).
