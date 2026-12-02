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

_Last updated: 2026-12-02_

- **Milestone:** M1 (Foundation) — in progress.
- Done: Next.js 16 + TypeScript app scaffolded (App Router, `src/`, Tailwind, ESLint).
- Done: shadcn/ui initialised (ADR-007). `src/components/ui/button.tsx`, `src/lib/utils.ts`;
  placeholder home page uses Button. Typecheck, lint and build pass.
- Not started: Prisma/PostgreSQL, Docker Compose, CI, base layout, test setup, folder
  structure from Appendix A.

## Next Steps (M1 — Foundation)

Exit criteria (RFC §16.2): local one-command setup; migrations run; CI green.

- [ ] Get answers to the RFC §17.1 open decisions (see below).
- [ ] Create the Appendix A folder structure (`modules/`, `server/`, `lib/`, `validation/`, `tests/`).
- [ ] Add `src/lib/env.ts` with Zod-validated environment variables.
- [ ] Pin a compatible Better Auth + Prisma + Node version set (RFC §5.2: Prisma 7, not 8).
- [ ] Set up Prisma with PostgreSQL; `src/lib/prisma.ts` singleton; first migration.
- [ ] Add Docker Compose (`postgres`, `redis`, optional `inngest` dev server).
- [ ] Add test setup (unit + integration; Playwright later).
- [ ] Add CI workflow: install from lockfile, lint, typecheck, test, build.
- [ ] Base layout / UI shell.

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

<!--
Template:

### ADR-NNN — Title
- **Date:** YYYY-MM-DD · **Status:** Proposed | Accepted | Superseded by ADR-NNN
- **Decision:** What was decided.
- **Why:** The reason; RFC section; alternatives considered.
-->
