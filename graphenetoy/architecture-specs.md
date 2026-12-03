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
- Add decisions as `ADR-NNN` entries (newest at the bottom). Never delete one; mark it
  `Superseded by ADR-NNN`.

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

_Last updated: 2026-12-03_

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
- Done: Sign-in UI — `/login` and `/signup` in `src/app/(auth)/`, built 1:1 from the client's
  Stitch design with Bubblegum Sans + Varela Round and brand colour tokens (ADR-010,
  `UI-spec.md`).
- Not started: Live Neon DB provisioning, Docker Compose, CI, base storefront layout, domain `modules/`, Resend/2Factor wiring, `/reset-password` page.

## Next Steps (M1 — Foundation)

Exit criteria (RFC §16.2): local one-command setup; migrations run; CI green.

- [ ] Get answers to the RFC §17.1 open decisions (see below).
- [ ] Create the Appendix A folder structure (`modules/`, `server/`, `lib/`, `validation/`, `tests/`).
- [x] Add `src/lib/env.ts` with Zod-validated environment variables.
- [x] Pin a compatible Better Auth + Prisma + Node version set (RFC §5.2: Prisma 7, not 8).
- [x] Set up Prisma schema, ordered migrations `001`–`012`, `src/lib/prisma.ts` singleton, seed script, and schema constraint tests.
- [ ] Provision Neon PostgreSQL / Docker Compose (`postgres`, `redis`, optional `inngest` dev server) and deploy migrations to live DB.
- [ ] Add CI workflow: install from lockfile, lint, typecheck, test, build.
- [ ] Base layout / UI shell. (Brand tokens + fonts done — ADR-010; storefront shell pending.)
- [ ] `/reset-password` page (password-reset emails already link to it).
- [ ] Decide where the sign-up "Play Buddy" age band is stored on the account (UI-spec.md §8).

## Open Decisions (RFC §17.1 — do not resolve without the owner)

1. Guest checkout allowed, or account required? (RFC default: account required.)
2. Cash on Delivery supported? If yes, reservation and cancellation policy?
3. SMS/WhatsApp needed? (v1.1 already picks Resend + 2Factor; WhatsApp out of scope.)
4. Delhivery B2C account: API access, pickup location, auto-pickup, rate card, Scan Push auth header.
5. Cancellation / return / replacement / refund / damaged-item policies.
6. GST/HSN, invoice numbering and tax rules per category (confirm with accountant).
7. One admin role, or separate inventory/order-support roles?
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

### ADR-010 — Brand design system and auth screens (Stitch → Next.js)
- **Date:** 2026-12-03 · **Status:** Accepted
- **Decision:** Fonts become Bubblegum Sans (display, `font-heading`) + Varela Round
  (body, `font-sans`) via `next/font/google`. That replaces Geist Sans from ADR-007;
  Geist Mono is kept. The neutral shadcn palette in `globals.css` `:root` is replaced
  with brand tokens sampled from the client's Stitch design and logo (primary
  `#005EA8`, red `#D9231B`, navy text `#0A2540`, warm cream grounds, beige `#E6D7BC`
  borders, base radius 1rem). Added `/login` and `/signup` under the `(auth)` route group,
  as separate routes sharing `components/auth/*`, wired to the existing Better Auth client
  (email/password, Google, phone OTP). Stitch's "Apple" button became "Phone" (OTP),
  because Apple isn't a configured provider. Full rationale, measurements and open items
  are in `UI-spec.md`.
- **Why:** User request: replicate the client-approved Stitch login/sign-up design in a
  kid-friendly style with the client's logo. RFC §16 lists "UI shell, design system"
  under M1.

### ADR-011 — Display font: Milkyway (trial with the DEMO file)
- **Date:** 2026-12-03 · **Status:** Accepted (trial; licensed file required before launch)
- **Decision:** The display font (`font-heading`) changes from Bubblegum Sans (ADR-010) to
  Milkyway, loaded via `next/font/local` from `src/app/fonts/Milkyway-DEMO.ttf`. Varela
  Round stays the body font. The file is the personal-use DEMO, so it is git-ignored. It
  has letters only, so Bubblegum Sans stays in the stack to supply digits and punctuation.
  Supersedes ADR-010's display-font choice only.
- **Why:** Client request. Before launch: buy the commercial licence, replace the file,
  un-ignore it, and remove Bubblegum Sans if the full font covers all characters
  (`UI-spec.md` §2).
