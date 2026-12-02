---
title: "Toy Store E-commerce Platform — 2-Week AI Agent Execution Plan"
document_id: "TSE-PLAN-001"
version: "1.0"
status: "Execution plan"
source_of_truth: "Toy_Store_Ecommerce_System_Design.md (v1.1)"
owner: "Two-person development team"
duration: "14 calendar days"
last_updated: "2026-12-02"
---

# Toy Store E-commerce Platform
## Two-Week Step-by-Step Implementation Plan

> **Purpose:** Give two developers and an AI coding agent a sequenced, testable plan to deliver a polished e-commerce MVP using the architecture already agreed in `Toy_Store_Ecommerce_System_Design.md`.

> **Planning assumption:** This is an aggressive 14-calendar-day MVP plan for two developers working in parallel, with daily integration and review. It assumes product content, branding, provider accounts, credentials, shipping pickup configuration, tax rules and business policies are supplied promptly. It does **not** guarantee production readiness or 10,000-user capacity in two weeks. The 10,000-VU objective requires measured load testing and may lead to follow-up infrastructure work.

---

# 0. Instructions for the AI coding agent

## 0.1 Read these files first

1. Read `Toy_Store_Ecommerce_System_Design.md` completely before changing code. Treat it as the architecture source of truth.
2. Read this plan completely. Execute the days in order; do not skip dependencies.
3. Inspect the existing repository before scaffolding. If a project already exists, preserve its conventions unless they conflict with the approved architecture.
4. Use the vendor documentation links in the system design when implementing integrations. Do not invent API URLs, payload fields, webhook signatures, status codes, rate limits or provider capabilities.

## 0.2 Non-negotiable architecture decisions

- **Application:** Next.js App Router, TypeScript, Node.js runtime. One customer-facing application and a modular monolith. No separate Express API.
- **Authentication:** Better Auth integrated in Next.js. Better Auth owns user identity, credential, account, session and verification persistence. Do not build a parallel password/session system.
- **Database:** Neon PostgreSQL + Prisma. PostgreSQL is the durable source of truth for users' app data, products, prices, carts, orders, payments, inventory, shipments and audit records.
- **Redis:** Upstash Redis for distributed rate limits and selective shared caching only. Redis is never authoritative for orders, payment state or inventory.
- **Background processing:** Inngest for retryable functions and scheduled jobs because the application is deployed on Vercel. Do not run a long-lived BullMQ worker inside Vercel Functions. BullMQ is not part of this deployment plan.
- **Hosting:** Vercel for Next.js; Neon for PostgreSQL; Upstash for Redis.
- **Payments:** Razorpay Orders API, Checkout, server-side signature verification and webhooks.
- **Shipping:** Delhivery **B2C** APIs and Scan Push webhooks. Do not use Delhivery B2B/LR endpoints. The exact API schema and webhook authentication must be confirmed in the retailer's authenticated Client Developer Portal.
- **Images:** Cloudinary or the approved image provider. Store image metadata and URLs in PostgreSQL, not image binaries.
- **Messaging:** Resend for transactional email; 2Factor for SMS/OTP, subject to sender/template/DLT setup and business approval.
- **Validation:** Zod or an equivalent runtime schema library for server-boundary input.
- **Testing:** Unit/integration tests plus Playwright E2E. k6 (or equivalent) for load tests.
- **Local environment:** Docker Compose for local PostgreSQL and Redis where useful; Vercel/Neon/Upstash preview environments for provider-like integration testing.

## 0.3 How the agent must work

For every task:

1. State the files it intends to create or modify before making broad changes.
2. Implement the smallest complete vertical slice rather than generating unrelated scaffolding.
3. Keep UI components separate from server-only services and data access.
4. Mark server-only modules clearly and never import secrets, Prisma or provider SDKs into Client Components.
5. Validate every Server Action and Route Handler as if it were a public endpoint: validate input, authenticate, authorize and re-check business invariants.
6. Add or update tests in the same task as the feature.
7. Run formatter, lint, typecheck, relevant tests and production build before declaring a task complete.
8. Report actual commands and results. Never claim a test passed unless it was run.
9. Do not store real credentials in source control. Update `.env.example` using placeholders only.
10. Do not silently decide product policy. Raise an explicit decision request or record the project owner's confirmed decision in `docs/DECISIONS.md`.

## 0.4 Stop conditions — do not guess

Stop and ask the project owner, or implement only a clearly isolated placeholder, when any of these block correct implementation:

- Guest checkout vs account-required checkout. Baseline in the system design is guest browsing and account required at checkout; guest cart is optional. Unless the owner confirms guest checkout, build authenticated carts and require sign-in for checkout.
- Cash on Delivery (COD). Do not implement COD unless explicitly approved, including its stock reservation and cancellation rules.
- GST/HSN, tax rates, invoice numbering, tax-inclusive vs tax-exclusive pricing. Do not invent legal/tax rules; obtain owner/accountant-approved rules.
- Returns, replacement, damaged-item, cancellation and refund policy. Implement only agreed transitions and avoid exposing unsupported options.
- Delhivery account-specific B2C access, pickup location, rate card/serviceability, auto-pickup, staging/production tokens and Scan Push configuration.
- SMS sender ID, DLT entity/template registration, template IDs, recipient consent and production approval.
- Resend verified sending domain/from address.
- Pricing, catalogue details, imagery, legal pages, contact information and delivery promises.

When a decision is unresolved, add a row to `docs/DECISIONS.md` with: question, options, recommendation, owner, decision date and implementation impact.

---

# 1. Target outcome after 14 days

Deliver a staging-ready, end-to-end e-commerce MVP with the following working journey:

1. A visitor can browse a responsive toy storefront, category pages and product detail pages.
2. A customer can register, verify email, sign in and manage profile and delivery addresses using Better Auth.
3. An administrator can securely manage products, variants/SKUs, categories, images, pricing and inventory.
4. A customer can search/filter products, add items to a persistent cart and proceed to checkout.
5. Checkout recalculates authoritative pricing on the server and reserves inventory in a PostgreSQL transaction.
6. The application creates a Razorpay order; payment is verified on the server and reconciled through webhooks.
7. After an eligible paid order, the application creates a Delhivery B2C shipment using the account-approved API contract, stores the AWB and tracking metadata, and handles Scan Push events.
8. Customer and admin order views show a normalized order/shipment timeline.
9. Inngest functions send email/SMS notifications and run stock/payment/shipping reconciliation tasks.
10. Staging deployment, CI, basic monitoring, backup checks, security tests and a measured performance baseline are complete.

## 1.1 Explicitly not promised by Day 14

- Verified capacity for 10,000 concurrent users. A load-test scenario/report can be delivered; passing 10,000 VUs is not guaranteed.
- Native iOS/Android application, multi-vendor features, multi-warehouse stock, international currencies or logistics.
- Advanced recommendation/search infrastructure or a dedicated search cluster.
- Complex loyalty, subscriptions, promotions engine, WhatsApp campaigns or custom ERP.
- Production activation of Delhivery, Razorpay, email or SMS if merchant onboarding/credentials/approvals are unavailable.
- Tax/legal correctness without business/accountant-approved rules.

---

# 2. Team model and working agreement

Use one Git repository and one agreed Prisma schema. Both developers review cross-cutting changes.

| Area | Developer A — application/data/integrations | Developer B — UI/customer experience | Shared responsibility |
|---|---|---|---|
| Foundation | Next.js configuration, Prisma, Neon, Better Auth, CI, environment validation | Design system, responsive shell, page layouts, navigation | Architecture, code conventions, repository setup |
| Catalog | Product/category/variant services, search query, inventory model | Home, listing, product details, filters, admin product forms | DTOs, data contract, product content |
| Cart/checkout | Cart, price calculation, reservations, order creation | Cart UI, address book, checkout UI, order confirmation | End-to-end checkout and race tests |
| Payment/shipping | Razorpay, Delhivery adapter, webhook handlers, Inngest | Payment states, tracking timeline, admin fulfilment UI | Provider sandbox tests and error handling |
| Release | Deployment, migrations, secrets, monitoring, backup checks | Responsive QA, accessibility, visual polish, Playwright journeys | Security review, load testing, go/no-go |

## 2.1 Daily routine

- **Start of day (15 minutes):** review yesterday's acceptance criteria, blockers and today's task split.
- **During work:** small feature branches; open PRs early; no branch should remain unreviewed for more than one day.
- **Integration checkpoint:** one shared staging/preview deployment daily when possible.
- **End of day:** run checks, update task statuses and record unresolved decisions.
- **Definition of done:** code, tests, UI states, authorization, error handling, documentation and acceptance checks all exist.

Recommended board columns: `Backlog`, `Ready`, `In Progress`, `Review`, `Blocked`, `Done`.

---

# 3. Day-by-day execution plan

## Day 1 — Project foundation, decisions and developer experience

**Outcome:** Repository runs locally; architecture and product-policy blockers are visible; preview environments are prepared.

### Developer A — foundation

- Inspect repository and preserve valid existing code.
- Scaffold/configure Next.js App Router with TypeScript and Node.js runtime for server routes requiring Prisma/providers.
- Configure ESLint, formatting, strict TypeScript, path aliases and import boundaries.
- Add validated environment configuration (e.g. Zod-based `env.ts`).
- Add Prisma and connect to a Neon development branch using a pooled runtime URL and a direct/unpooled migration URL as required by the chosen Prisma/Neon setup.
- Add Docker Compose for local PostgreSQL and Redis; do not assume local services replace staging/production managed services.
- Add GitHub Actions baseline: install from lockfile, lint, typecheck and build.

### Developer B — UI foundation

- Confirm brand inputs: logo, colours, fonts, toy-shop name and reference sites. If not supplied, create a neutral temporary design system and mark tokens as replaceable.
- Add Tailwind and shared UI primitives (buttons, inputs, cards, badges, dialogs, tables, skeletons, empty/error states).
- Build responsive application shell: header, search entry, category navigation, mobile navigation, footer and page container.
- Create initial routes/placeholders for storefront, auth, account and admin.
- Ensure keyboard navigation, visible focus, labels and contrast.

### Shared decisions to request today

- Checkout account requirement / guest cart.
- COD yes/no.
- Approved GST/HSN/tax/invoice rules.
- Cancellation/return/refund policy.
- Delhivery account access, B2C entitlement, pickup location, auto-pickup and staging credentials.
- Razorpay test credentials.
- Resend verified sender/domain and 2Factor onboarding/template status.

### Deliverables

- Running Next.js application.
- `.env.example` with placeholder values and no secrets.
- `README.md` with local setup commands.
- `docs/DECISIONS.md` with unresolved and confirmed decisions.
- CI workflow green on initial branch.

### Acceptance criteria

- A new developer can install dependencies and run the app using documented steps.
- Local database and Redis can be started through Docker Compose.
- `lint`, `typecheck` and `build` pass.
- Vercel preview deployment is connected to the repository, or the blocker is documented.

---

## Day 2 — Database schema, Better Auth and access control foundation

**Outcome:** Database migrations work and customer/admin identity flows are connected to Better Auth.

### Developer A — database/auth

- Verify currently supported Better Auth + Prisma + Next.js versions in official docs. Pin a compatible set; do not blindly upgrade major versions.
- Configure Prisma Client singleton and Neon pooled connection for runtime; keep migration connection configuration separate where required.
- Configure Better Auth Next.js handler at `/api/auth/[...all]` with PostgreSQL adapter.
- Generate and apply Better Auth schema using the documented integration. Do not recreate auth user/session/account/verification tables manually if Better Auth owns them.
- Add server-only session helper and authorization helpers (`requireUser`, `requireAdmin`, owner checks).
- Make admin role assignment server-controlled. Seed the initial admin only through a protected one-time seed/invite process; never allow public sign-up to choose `ADMIN`.
- Add rate limiting for auth endpoints after Upstash Redis configuration is available; use conservative safe defaults meanwhile.

### Developer B — auth UI

- Build sign-up, sign-in, verify-email, forgot-password and reset-password screens.
- Add loading, success and failure states; generic errors where needed to avoid account enumeration.
- Add account menu and auth-aware navigation.
- Create initial profile and address page layouts.
- Make forms accessible and responsive.

### Deliverables

- Better Auth configured and reachable.
- Initial auth and app schema migrations.
- Session and role helpers.
- Auth screens connected to real auth endpoints.

### Acceptance criteria

- User can sign up, verify email where provider setup allows, sign in and sign out.
- Unauthenticated user cannot access protected account data.
- Customer cannot assign themselves an admin role or access admin paths/data.
- Session lookup is server-side; cookie presence alone is not treated as proof of authentication.
- Integration tests cover session retrieval and role authorization.

---

## Day 3 — Customer profile, address book and base storefront UX

**Outcome:** Customer profile/address data is persisted and the storefront has a coherent visual foundation.

### Developer A — data/services

- Add `CustomerProfile` only for application-specific fields not owned by Better Auth.
- Add `Address` model with recipient, phone, address lines, landmark (if approved), city, state, PIN code, default flag and user relation.
- Add validation schemas for profile and address create/update/delete.
- Implement server services/DAL with strict ownership checks.
- Add indexes for `userId` and default address lookup.

### Developer B — UI

- Complete homepage sections: hero, featured categories, featured products (placeholder data only until real catalogue is available), trust/delivery content and footer.
- Build account profile page and address book forms.
- Add add/edit/delete/default-address interactions.
- Build responsive product-card and category-tile components with consistent image aspect ratios.
- Add route-level loading, empty and error states.

### Deliverables

- Profile/address schema and migrations.
- Account UI connected to persistence.
- Home page and shared storefront components.

### Acceptance criteria

- Customer can update their profile and manage multiple addresses.
- User A cannot read or edit User B's addresses by changing an ID.
- Default address behavior is deterministic and enforced in the service/database.
- Storefront works at mobile, tablet and desktop breakpoints.

---

## Day 4 — Product, category, brand and variant catalogue

**Outcome:** Admin can create and manage the catalogue; customers can view real product data.

### Developer A — catalogue domain

- Implement Prisma models: `Category`, optional `Brand`, `Product`, `ProductVariant`, `ProductImage` and controlled attributes/age guidance.
- Add unique product slug and SKU constraints; add indexes for status, category, brand and product relations.
- Build product CRUD service with draft/published/archived lifecycle.
- Build category and brand management services.
- Add Zod schemas for create/update/publish/archive operations.
- Add safe public DTOs that do not leak admin-only fields.

### Developer B — catalogue UI

- Build product listing page with responsive grid, cards, price presentation, availability hint and pagination controls.
- Build product details page with gallery, description, age guidance, variants and add-to-cart entry point.
- Build admin product list, create/edit form, variant editor and category selectors.
- Include skeletons, validation errors, empty state and confirmation dialogs for archive/delete-like actions.

### Deliverables

- Product/catalogue migrations and services.
- Admin product CRUD UI.
- Public product detail/list pages using database data.

### Acceptance criteria

- Admin can create, update, publish and archive a product and variants.
- SKU and slug uniqueness are enforced by database constraints.
- Unpublished/archived products are not available to public catalogue queries.
- Public product pages have valid metadata/title/description and no private caching.

---

## Day 5 — Product images, search, filters and catalogue quality

**Outcome:** Product discovery and image handling are usable end-to-end.

### Developer A — search/image integration

- Integrate Cloudinary or the business-approved image provider through a server-side adapter or signed direct-upload flow.
- Validate file type, file size and dimensions; store only image URL, alt text and ordering metadata in PostgreSQL.
- Add PostgreSQL full-text search document/vector across product name, brand, category and description; create GIN index through a migration.
- Add B-tree indexes for frequently used filters based on actual query patterns.
- Implement query validation, allowlisted sort fields, deterministic tie-breaker and page-size cap.
- Use `EXPLAIN ANALYZE` on representative seeded data; record query plan observations.

### Developer B — discovery UI

- Build search interaction with query state reflected in URL.
- Build filters for category, brand, price range, age group/toy type and availability where data exists.
- Add sort options (price low/high, newest and popularity only if popularity metric is defined).
- Add pagination or load-more behavior with stable navigation.
- Add image gallery, alt text and optimized responsive image display.

### Deliverables

- Image upload/storage adapter.
- Search indexes and catalogue query service.
- Search/filter/sort UI.

### Acceptance criteria

- Search and filters combine correctly and preserve URL state.
- Sorting is deterministic and pagination does not return duplicate/missing items under stable data.
- Invalid sort/filter parameters are rejected or safely defaulted.
- Images are not stored as binary blobs in PostgreSQL.
- Catalogue cache strategy is documented; only public fields may be cached.

---

## Day 6 — Inventory model and admin stock operations

**Outcome:** Stock can be managed safely by SKU before cart/checkout relies on it.

### Developer A — inventory domain

- Add `Inventory`, `InventoryMovement` and `InventoryReservation` schema models.
- Enforce one inventory balance per sellable variant in the single-location baseline.
- Implement inventory read/adjust services. Every manual adjustment requires an actor and reason and creates an immutable movement record.
- Implement conditional reservation primitive using a transaction/conditional update; maintain invariant `0 <= reserved <= onHand`.
- Never use Redis as stock authority.
- Add concurrency tests for two requests attempting to reserve the last unit.

### Developer B — inventory UI

- Add stock quantity and availability to admin variant editor.
- Build inventory list with SKU, product, on-hand, reserved and available quantity.
- Build stock-adjustment form with reason selection/free-text note and confirmation.
- Add low-stock indicator using a configurable threshold (owner-approved default; do not invent threshold in policy without recording it).
- Show only an availability hint on customer product pages; never imply stock is reserved until checkout.

### Deliverables

- Inventory migrations/services.
- Admin inventory operations.
- Concurrency test suite.

### Acceptance criteria

- Stock adjustments are auditable.
- Two concurrent reservations for the last unit cannot both succeed.
- Database invariant is maintained after reservation/release/commit.
- UI labels available stock as a current hint, not a guaranteed checkout promise.

---

## Day 7 — Persistent cart and checkout preparation

**Outcome:** Customers can maintain carts and the application can calculate server-authoritative totals.

### Developer A — cart/pricing

- Add `Cart` and `CartItem` schema and unique active cart constraints.
- Implement authenticated cart persistence. Do not implement guest cart unless the owner explicitly approves and the extra complexity is scheduled.
- Implement add/update/remove/merge operations with ownership checks and quantity limits.
- Refresh product name/SKU/price/active status from PostgreSQL when returning cart data.
- Implement price calculation service using integer paise; never use floating-point money.
- Define shipping/tax/coupon calculation interfaces; plug in only owner-approved tax, shipping and coupon policy.

### Developer B — cart UI

- Build add-to-cart control, cart drawer/page, quantity controls, remove action and empty state.
- Show item image, product/variant, current unit price, quantity, line total and subtotal.
- Display messages when price or stock has changed.
- Add checkout entry point and sign-in redirect preserving intended navigation.

### Deliverables

- Persistent cart backend and UI.
- Server-side pricing utility and unit tests.
- Checkout contract draft.

### Acceptance criteria

- Authenticated user cart persists across reload and sign-in sessions.
- One cart cannot be accessed by another user.
- Browser-supplied price/discount is ignored; totals are recalculated on server.
- Quantity and product active/stock rules are enforced.

---

## Day 8 — Checkout, orders and stock reservation lifecycle

**Outcome:** A customer can submit checkout and receive a durable pending order without yet depending on a payment provider response.

### Developer A — checkout/order backend

- Add `Order`, `OrderItem`, `OrderAddressSnapshot`, `OrderStatusHistory` (or equivalent), `CheckoutIdempotency` and outbox/event models.
- Store order item snapshots: product name, SKU, variant, quantity, unit price, discount/tax components and currency.
- Store all amounts in integer paise plus currency code.
- Re-read cart, product status, price, applicable policy, address and stock inside server-side checkout workflow.
- Create order, order items, inventory reservations and outbox event in one short PostgreSQL transaction.
- Enforce checkout idempotency key with a unique constraint; retry returns existing pending order rather than duplicating it.
- Add Inngest function to expire active stock reservations and release reserved inventory safely.

### Developer B — checkout/order UI

- Build checkout steps: address selection, order summary, delivery option if available, review and submit.
- Show server-calculated subtotal, eligible discount, shipping/tax line items and final total.
- Add inline validation, loading/progress, failure and retry UI.
- Build order confirmation/pending-payment page.
- Build customer order list/detail skeleton with statuses and item snapshots.

### Deliverables

- Checkout and order migrations/services.
- Reservation expiry function.
- Checkout UI and order confirmation page.

### Acceptance criteria

- Server calculates all monetary values; client cannot alter total.
- Checkout is idempotent for repeated submissions.
- Stock reservation and order creation commit atomically.
- Expired reservations release once; repeated expiry jobs are harmless.
- No provider HTTP request is made while a database transaction is open.

---

## Day 9 — Razorpay payments and payment webhooks

**Outcome:** Online payment works in Razorpay test mode, with server-side verification and safe retry behavior.

### Developer A — payment backend

- Add `PaymentAttempt`, `Refund` and `WebhookEvent` models with unique provider event/reference constraints.
- Create Razorpay order server-side using the authoritative order amount and currency.
- Store provider order ID and payment attempt before returning required checkout configuration to the browser.
- Implement checkout signature verification with server-held secret and the correct provider-required input.
- Implement webhook Route Handler. Verify HMAC using exact raw request body and webhook secret; reject invalid signatures.
- Deduplicate event IDs, tolerate repeated/out-of-order events and apply explicit payment/order state transitions.
- Add Inngest payment reconciliation for stale pending/ambiguous attempts.
- Never store card number or CVV.

### Developer B — payment/customer UI

- Integrate Razorpay Checkout in the client-facing checkout flow.
- Display processing, success, failure and retry states.
- Ensure browser callback is treated as a signal only; show final paid status from server-confirmed state.
- Add order payment status to customer and admin views.

### Deliverables

- Razorpay adapter and webhook handler.
- Payment event persistence and reconciliation function.
- Sandbox checkout flow.

### Acceptance criteria

- Payment order amount comes from server data only.
- Invalid callback signature and invalid webhook signature are rejected.
- Duplicate webhooks do not double-confirm orders or duplicate fulfilment.
- Out-of-order events cannot regress a captured payment to failed.
- Payment success can still be recovered if the customer closes the browser before redirect.

---

## Day 10 — Delhivery B2C shipping integration

**Outcome:** Paid/eligible orders can be manifested with Delhivery in staging, receive an AWB and show shipment status.

### Before coding — mandatory provider validation

- Confirm the retailer's Delhivery account has B2C API access.
- Confirm staging and production base URLs/tokens in the Client Developer Portal.
- Confirm registered pickup location and address, pickup/auto-pickup settings, serviceable PIN codes and rate-card rules.
- Confirm exact shipment/manifestation request and response schemas, AWB/waybill flow, label retrieval, pickup request flow and cancellation eligibility from the authenticated portal.
- Confirm Scan Push event format and the exact configured webhook header/token/auth mechanism. Do not assume the webhook uses HMAC.
- Confirm available NDR actions and the data required to submit them.

### Developer A — Delhivery adapter

- Implement server-only `DelhiveryClient` with token auth, timeouts, safe logging and environment-specific base URL.
- Implement serviceability/rate lookup using verified B2C APIs.
- Implement shipment creation/manifestation, AWB retrieval, label retrieval and pickup request as supported by the merchant account.
- Persist provider shipment ID, AWB, pickup location, raw/normalized status and minimal redacted response metadata.
- Implement Scan Push Route Handler with configured authentication, payload validation and deduplication.
- Add deterministic status mapper for Delhivery scan type/NSL/status/location into internal shipment status.
- Add Inngest shipping reconciliation to query tracking for active/stale shipments and recover missed Scan Push updates.
- Add NDR visibility/action workflow only for actions the account supports and the store has approved.

### Developer B — shipping UI

- Add delivery PIN-code/serviceability feedback to product/checkout where the provider contract supports it.
- Add admin shipment panel: create shipment, AWB, label link/reference, pickup request status, last scan and exception/NDR status.
- Add customer tracking timeline with normalized customer-friendly states: shipment created, picked up, in transit, out for delivery, delivered, delivery attempted/exception, RTO/cancelled.
- Do not expose raw provider status codes as the primary customer label; keep them available in admin diagnostics.

### Deliverables

- Delhivery B2C provider adapter.
- Shipment, shipment event, pickup request and shipping webhook records/migrations.
- Scan Push endpoint and reconciliation function.
- Admin/customer shipping views.

### Acceptance criteria

- No B2B/LR API endpoint is used.
- Shipment creation is idempotent; retry cannot create duplicate shipments when an existing provider reference can be reconciled.
- Webhook authentication follows the account-confirmed configuration.
- Duplicate Scan Push events create one logical shipment event.
- A missed event is eventually recoverable via tracking reconciliation.
- Staging integration is tested with provider-approved test data. Do not send test shipments to real customers.

---

## Day 11 — Notifications, Inngest functions and admin order workflow

**Outcome:** Important customer/admin events generate retryable email/SMS and administrators can process eligible orders.

### Developer A — notifications/jobs

- Build provider adapters for Resend and 2Factor; keep provider API calls out of domain services.
- Configure email templates for account verification (if handled by Better Auth mail hook), order placed, payment confirmed/failed, shipment dispatched, out for delivery, delivered and refund updates where policy exists.
- Configure SMS templates for OTP and selected high-value order/delivery events only after sender ID, template ID, DLT and consent approvals are confirmed.
- Add Inngest functions for `notification.send`, `invoice.generate` (if invoice rules are confirmed), `outbox.dispatch`, reservation expiry, payment reconciliation and shipping reconciliation.
- Use bounded retries/backoff, idempotency keys, delivery status persistence and terminal-failure visibility.
- Avoid including full address, payment data, auth tokens or sensitive information in logs/messages.

### Developer B — admin/customer workflow

- Build admin order list with filters/status, order detail, item/address/payment/shipping summary and event timeline.
- Add actions for only approved transitions: mark processing/ready to ship, initiate supported shipment creation, record internal note, cancellation/refund when policies and provider APIs allow.
- Build customer notifications preference UI only if the business wants preference controls within this MVP.
- Add notification delivery status in admin diagnostics (not full secrets/payloads).

### Deliverables

- Resend and 2Factor adapters.
- Inngest event/functions and retry policies.
- Admin order detail and operational actions.

### Acceptance criteria

- Order flow does not fail merely because email/SMS provider is down.
- Failed notifications retry and eventually surface in a failed state for operator review.
- Replayed jobs do not send duplicate messages when provider/idempotency support allows suppression; otherwise record delivery attempts and use application-level deduplication.
- SMS is not sent to unconsented or unapproved destinations/templates.
- Admin mutations are role-protected and audit logged.

---

## Day 12 — Complete admin dashboard, quality pass and security hardening

**Outcome:** Admin can manage the daily store workflow; critical security and UI quality issues are addressed.

### Developer A — hardening

- Review authorization on every Server Action, Route Handler, service and DAL function.
- Add Redis-backed rate limits for sign-in/sign-up/password reset, coupon checks, search abuse and checkout.
- Review trusted origins, cookie settings, CSRF/origin protections, secret exposure and webhook payload size limits.
- Add audit logs for product/price/stock/order/refund/admin actions.
- Add structured logging with request/correlation ID; redact tokens, credentials and customer-sensitive data.
- Add indexes based on actual query patterns and review query plans.
- Add safe error envelopes and provider timeouts.

### Developer B — UI completion

- Complete admin dashboard summary: recent orders, low stock, orders awaiting processing and shipment/payment exceptions.
- Complete product/category/image/variant editing states.
- Complete customer order details and delivery timeline.
- Run responsive QA across mobile/tablet/desktop.
- Fix accessibility issues: labels, keyboard support, focus management, semantic headings, contrast and status announcements.

### Deliverables

- Admin MVP and security checklist.
- Audit logging and rate limits.
- Responsive and accessibility fixes.

### Acceptance criteria

- Customer cannot read another customer's cart, profile, address or order (IDOR tests).
- Non-admin cannot perform product, inventory, fulfilment or refund operations.
- All server mutations validate inputs and permissions server-side.
- No secrets are committed or exposed in client bundles.
- Core UI works with keyboard and screen-reader-friendly semantics.

---

## Day 13 — Full end-to-end, reliability and performance testing

**Outcome:** Complete flows are tested on staging; critical defects are fixed; performance baseline is recorded.

### Developer A — backend/provider tests

- Run migration tests against a fresh database and a staging Neon branch.
- Run integration tests for Better Auth, Prisma, inventory reservation, checkout transaction rollback, idempotency, Razorpay webhook verification and Delhivery Scan Push mapping.
- Test provider timeout/failure behavior using mocks or staging sandbox.
- Test Inngest retries, duplicate events, function replay and reservation expiration.
- Test Neon pooled-connection behavior under realistic concurrency; verify pool sizing and query latency.
- Test backup/restore or point-in-time recovery capability available on selected Neon plan.

### Developer B — E2E and UX tests

- Playwright customer journey: register → verify → sign in → browse → search/filter → product detail → add to cart → address → checkout → Razorpay sandbox → order detail → shipment timeline.
- Playwright admin journey: admin sign-in → create/edit/publish product → update stock → view order → create staging shipment → inspect tracking event.
- Test error states: out of stock, invalid PIN, payment failure, delayed webhook, provider unavailable, empty cart and unauthorized access.
- Test browser/mobile layout and performance of key pages.

### Shared — load/reliability tests

- Start with 100–500 VUs, then 1,000–3,000 VUs if staging limits allow.
- Only attempt 10,000 VUs with owner approval, a production-like staging plan and controlled traffic mix. Do not hit live carrier/payment services with synthetic traffic.
- Record VUs, request rate, think time, route mix, p50/p95/p99, error rate, cache hit ratio, database pool use, query latency and queue age.
- Include a concurrency test where several requests attempt to reserve the last unit of one SKU; assert zero overselling.

### Deliverables

- Test report and defects list.
- Load-test baseline report.
- Restore/recovery checklist.

### Acceptance criteria

- All critical customer/admin E2E journeys pass in staging.
- No oversell in controlled race tests.
- Duplicate payment/shipping webhooks and job retries are harmless.
- No critical/high security defects remain open.
- Performance claims are limited to observed test results; do not claim 10,000 users unless test actually passed with recorded conditions.

---

## Day 14 — Release candidate, production readiness and handover

**Outcome:** A documented release candidate is ready for owner acceptance and controlled production launch.

### Developer A — release operations

- Configure Vercel production and preview environment variables separately.
- Confirm Neon production branch, pooled runtime URL, direct migration URL, backup settings and access roles.
- Confirm Upstash TLS connection and rate-limit configuration.
- Confirm Inngest production keys and function deployment.
- Confirm Better Auth canonical URL, trusted origins, secure cookies and email delivery.
- Confirm Razorpay live credentials/webhook endpoint only after merchant approval and test evidence.
- Confirm Delhivery production B2C token, pickup location, rate card, serviceability, Scan Push authentication config and approved pickup behavior.
- Confirm Resend domain, 2Factor sender/templates/DLT/consent requirements.
- Run production migration plan and smoke test; verify rollback steps.

### Developer B — final UX and handover

- Complete final visual review and content checks.
- Verify product descriptions, prices, images, delivery information, policies, support/contact details and footer links are supplied/approved by the business.
- Prepare admin user guide: add product, update stock, process order, create shipment, handle exception and retry notification.
- Prepare customer-support notes for pending payment, delivery attempt, NDR and RTO.

### Shared release gate

- Obtain business owner sign-off for terms, tax, shipping, return/refund and notification policies.
- Confirm admin access and account ownership for all vendors.
- Verify backups and recovery instructions.
- Verify error monitoring and alert contacts.
- Decide whether to launch to a limited audience first.

### Deliverables

- Release candidate / production deployment (only if all prerequisites pass).
- Runbook, environment-variable inventory and admin guide.
- Final test report and known-issues list.

### Acceptance criteria

- Release gates in the system design are satisfied.
- All provider credentials are production-approved and stored securely.
- Rollback procedure is understood and tested where feasible.
- The owner accepts known limitations and operating costs.

---

# 4. Work breakdown by feature and required artifacts

This section is the agent's implementation checklist. A feature is not complete merely because a page exists; it must include persistence, validation, permissions, errors and tests.

## 4.1 Authentication and authorization

- [ ] Better Auth configured with supported Prisma adapter and Neon PostgreSQL.
- [ ] Email/password sign-up and sign-in.
- [ ] Email verification and password reset through approved email delivery.
- [ ] Secure session cookies and server-side session retrieval.
- [ ] Customer/admin role policy; admin role assigned only by trusted server-side operation.
- [ ] `requireUser`, `requireAdmin`, owner checks and test coverage.
- [ ] Protected account/admin routes and private data not cached/shared.

## 4.2 Storefront and catalog

- [ ] Responsive homepage, header, nav, footer and mobile navigation.
- [ ] Category browsing and product listing.
- [ ] Product details, variants, gallery, age guidance and availability hint.
- [ ] Product search, category/brand/price/age filters, sorting and pagination.
- [ ] SEO metadata and open graph metadata for public pages.
- [ ] Public product cache/revalidation policy with explicit tags.

## 4.3 Admin and inventory

- [ ] Admin product/category/brand/variant management.
- [ ] Cloudinary upload integration, ordering and alt text.
- [ ] Price/MRP and SKU validation.
- [ ] Stock list, manual adjustment with reason and audit log.
- [ ] Low-stock view with owner-approved threshold.
- [ ] Admin order and shipment exception dashboard.

## 4.4 Cart and checkout

- [ ] Authenticated persistent cart (guest cart only if approved).
- [ ] Cart quantity validation and product/price refresh.
- [ ] Address book and address snapshot on order.
- [ ] Server-side INR paise calculations.
- [ ] Tax/shipping/coupon components driven by approved policies.
- [ ] Idempotent checkout and atomic stock reservation/order creation.
- [ ] Expiry/release workflow for unpaid reserved stock.

## 4.5 Payments

- [ ] Razorpay order created server-side.
- [ ] Browser Checkout integrated.
- [ ] Signature verification server-side.
- [ ] Webhook HMAC verification using raw body and separate webhook secret.
- [ ] Unique webhook event ID and idempotent processing.
- [ ] Payment/order state machines are separate.
- [ ] Stale payment reconciliation and audit trail.
- [ ] Refunds only after policy/permission rules are approved.

## 4.6 Delhivery B2C shipping

- [ ] B2C entitlement and authenticated portal access verified.
- [ ] Serviceability/rate checks where supported and required.
- [ ] Shipment/manifestation creation and AWB persistence.
- [ ] Label generation/retrieval and storage reference.
- [ ] Pickup request or auto-pickup configuration verified.
- [ ] Scan Push webhook authentication and schema verified with Delhivery.
- [ ] Webhook deduplication and normalized shipment event timeline.
- [ ] Tracking API reconciliation for missed scans/stale shipments.
- [ ] NDR and RTO visibility; actions only where enabled and business-approved.
- [ ] Shipment cancellation/refund interaction documented.

## 4.7 Notifications and background jobs

- [ ] Resend provider adapter and verified sender.
- [ ] 2Factor adapter, sender/templates/DLT/consent checked.
- [ ] Inngest client and validated event schemas.
- [ ] Notification function with retries, dedupe and status records.
- [ ] Invoice generation only after tax/invoice rules are approved.
- [ ] Inventory reservation expiry function.
- [ ] Razorpay payment reconciliation function.
- [ ] Delhivery shipment reconciliation function.
- [ ] Outbox-to-Inngest dispatch pattern for critical post-commit work.

## 4.8 Operations and release

- [ ] Vercel preview/production environments.
- [ ] Neon pooled runtime URL and migration URL.
- [ ] Upstash Redis config and rate limits.
- [ ] Inngest development and production configuration.
- [ ] Docker Compose local setup.
- [ ] GitHub Actions lint/typecheck/test/build.
- [ ] Sentry or approved error monitoring.
- [ ] Structured logs and correlation IDs.
- [ ] DB backup/restore check and rollback plan.
- [ ] Playwright E2E, integration tests and k6 baseline.

---

# 5. Required data model checklist

The exact Prisma schema should be reviewed before migrations are finalized. The minimum logical entities are:

| Entity | Important ownership / notes |
|---|---|
| Better Auth User | Identity owned by Better Auth; role is server-managed. |
| Better Auth Session / Account / Verification | Better Auth-owned persistence; do not duplicate. |
| CustomerProfile | Optional app-specific customer preferences/contact data. |
| Address | Belongs to a user; snapshot delivery address into order. |
| Category | Supports parent/child hierarchy if required. |
| Brand | Optional normalized brand taxonomy. |
| Product | Catalog content, slug, category/brand, age guidance and status. |
| ProductVariant | One sellable SKU; attributes, MRP, selling price and tax classification. |
| ProductImage | External image URL, alt text and display order. |
| Inventory | Per-variant `onHand`, `reserved`, version and update timestamp. |
| InventoryReservation | Order/variant/quantity/expiry/status; terminal transition exactly once. |
| InventoryMovement | Immutable audit of stock adjustments and fulfilment movements. |
| Cart / CartItem | Authenticated cart by default; guest token only if approved. |
| Coupon | Only implement if campaign rules/limits are confirmed. |
| Order / OrderItem | Immutable item, SKU, price, quantity, tax and address snapshots. |
| PaymentAttempt / Refund | Provider IDs, amount, status and timestamps; one order may have multiple attempts. |
| WebhookEvent | Provider/event unique key, auth result and processing state. |
| Shipment / ShipmentEvent | Delhivery AWB/reference, pickup location, raw status/NSL metadata and normalized timeline. |
| PickupRequest | Delhivery PUR ID, pickup location/date/status when manual pickup is used. |
| ShippingWebhookEvent | Scan Push dedupe key, auth result and processing status. |
| Notification | Channel/template/status/provider ID; no secrets or unnecessary sensitive body. |
| OutboxEvent | Durable event written in the same transaction as critical business state. |
| AuditLog | Actor, action, target, reason, timestamp and correlation ID. |

## 5.1 Mandatory database invariants

- `0 <= Inventory.reserved <= Inventory.onHand`.
- Available quantity is `onHand - reserved`.
- One reservation may transition only once from `ACTIVE` to `COMMITTED` or `RELEASED`.
- SKU and product slug are unique.
- Cart item has one row per cart + variant.
- Webhook provider + event ID is unique where provider gives an event ID; otherwise use a documented deterministic dedupe key.
- Order/payment/shipment status transitions are validated by service rules.
- All monetary amounts use integer paise and an ISO currency code.
- Order item and delivery-address snapshots remain historically stable.
- PostgreSQL remains authoritative; Redis cache is never used to approve checkout stock or payment.

---

# 6. UI page inventory and acceptance checklist

## Public storefront

| Page / component | Required behavior |
|---|---|
| Home | Responsive hero, category navigation, curated products, trust/delivery information and footer. |
| Category/listing | Search, filters, sort, pagination, loading/empty/error states. |
| Product details | Images, description, variant selection, price, age guidance, availability hint and add to cart. |
| Search results | Query in URL, filters and no-results recovery. |
| Cart | Items, quantities, current pricing, remove, subtotal and checkout CTA. |
| Checkout | Address, order summary, policy-approved delivery/tax values, payment initiation and errors. |
| Order confirmation | Pending/confirmed state based on server payment state; order reference and next step. |

## Authentication/account

| Page | Required behavior |
|---|---|
| Sign up / sign in | Better Auth forms, validation and clear error states. |
| Verify / reset password | Email flow, expired/invalid link states. |
| Profile | Update permitted profile fields. |
| Addresses | Multiple addresses, edit/delete/default. |
| Orders | Order list, details, payment state and tracking timeline. |

## Admin

| Page | Required behavior |
|---|---|
| Dashboard | Recent orders, pending processing, low stock and exceptions. |
| Products | Create/edit/publish/archive; manage variants and images. |
| Categories/brands | CRUD and hierarchy if applicable. |
| Inventory | SKU balances, manual adjustment with reason, audit history. |
| Orders | Search/filter, customer/order summary, status timeline and approved actions. |
| Shipping | AWB, label, pickup, tracking events, NDR/exception/RTO view. |
| Notifications | Delivery status/failure diagnostics and safe retry where supported. |

Global UI requirements: responsive layout, keyboard accessibility, visible focus, semantic headings, explicit form labels, actionable error messages, loading skeletons, empty states, success feedback and confirmation for irreversible actions.

---

# 7. API / server action contract checklist

The system design defines representative routes. Use Server Actions for UI-driven same-app mutations where appropriate and Route Handlers for explicit HTTP contracts/webhooks. Keep domain logic in services and use consistent DTOs/error envelopes.

| Method / path | Purpose | Authorization |
|---|---|---|
| `GET/POST /api/auth/[...all]` | Better Auth handlers | Better Auth policy |
| `GET /api/products` | Catalog search/filter/sort/pagination | Public |
| `GET /api/products/[slug]` | Product details | Public |
| `GET /api/categories` | Active category tree | Public |
| `GET /api/cart` | Current cart | Authenticated customer by default |
| `POST /api/cart/items` | Add cart item | Cart owner |
| `PATCH /api/cart/items/[id]` | Update quantity | Cart owner |
| `DELETE /api/cart/items/[id]` | Remove cart item | Cart owner |
| `POST /api/checkout` | Revalidate, calculate, reserve and create pending order | Authenticated customer |
| `POST /api/payments/razorpay/verify` | Verify checkout signature/reconcile | Order owner; server verification |
| `POST /api/webhooks/razorpay` | Payment events | Razorpay webhook HMAC |
| `POST /api/webhooks/delhivery/scan-push` | Delhivery tracking scan | Account-configured header/token; confirm exact method |
| `POST /api/admin/shipping/delhivery/pickups` | Manual pickup request if enabled | Admin |
| `POST /api/admin/shipping/delhivery/ndr-actions` | Eligible NDR action if enabled | Admin |
| `GET /api/orders` | Customer order history | Authenticated customer |
| `GET /api/orders/[id]` | Order details and tracking | Owner or admin |
| `POST /api/orders/[id]/cancel` | Request cancellation under policy | Owner or admin |
| `POST /api/admin/products` | Create product | Admin |
| `PATCH /api/admin/products/[id]` | Update product | Admin |
| `POST /api/admin/inventory/adjustments` | Stock adjustment | Admin + audit log |
| `POST /api/admin/orders/[id]/refund` | Eligible refund | Admin + policy/step-up authorization |

Contract rules:

- Validate request bodies, query parameters and IDs at server boundaries.
- Never accept client-calculated order totals, discount values, stock or trusted role claims.
- Limit pagination size and allowlist sorting/filtering.
- Use idempotency keys for checkout and external side-effect creation.
- Return stable application error codes; do not expose stack traces or database errors.

---

# 8. Background functions / events

Use Inngest as the managed background-processing layer for Vercel. Define typed event payloads and idempotent functions.

| Event / function | Trigger | Responsibility | Idempotency key suggestion |
|---|---|---|---|
| `order.created` | Order + reservation transaction commits | Dispatch post-order work | `orderId` + event type |
| `payment.captured` | Verified Razorpay event/status | Commit stock, advance order, trigger fulfilment | `paymentAttemptId` |
| `payment.reconcile` | Scheduled/stale attempt | Query provider for ambiguous pending payment | `paymentAttemptId` |
| `inventory.reservation.expire` | Scheduled or delayed event | Release expired active reservations | `reservationId` |
| `shipping.create` | Paid/eligible order | Create Delhivery B2C shipment and store AWB | `orderId` / internal shipment request ID |
| `shipping.scan.received` | Verified Scan Push persisted | Normalize and append tracking event; send notification if needed | Provider event ID or deterministic scan key |
| `shipping.reconcile` | Scheduled | Query tracking for stale active shipments and recover missed pushes | `shipmentId` + reconciliation window |
| `notification.send` | Domain event | Send Resend email or approved 2Factor SMS | `notificationId` |
| `invoice.generate` | Confirmed order, if tax rules approved | Generate invoice artifact | `orderId` + invoice version |
| `outbox.dispatch` | Scheduled/event-driven | Retry publishing unprocessed outbox events | `outboxEventId` |

Every function must have bounded retries, exponential backoff for transient failures, terminal failure visibility, safe logging and provider timeouts. Do not blindly retry non-idempotent external operations; first reconcile whether the provider already completed the operation.

---

# 9. Testing strategy and definition of done

## Required test layers

- **Unit:** pricing, discount eligibility, order transitions, shipment status mapping, permission rules and validators.
- **Integration:** Prisma/Neon schema, Better Auth session, cart persistence, inventory reservation transaction, checkout idempotency, webhook deduplication and Inngest functions.
- **Contract:** Razorpay signature/webhook, Delhivery B2C shipment and Scan Push contract, Resend and 2Factor adapters using mocks or sandbox credentials.
- **E2E:** customer and admin Playwright journeys from Section 3.
- **Security:** IDOR, role bypass, CSRF/origin, malformed payload, rate limits, secrets and webhook forgery.
- **Performance:** k6 browsing/search/cart mix, controlled checkout concurrency, spike/soak when staging resources allow.
- **Recovery:** duplicate webhook, missed Delhivery scan, provider outage, function retry, Redis outage and database restore.

## Definition of done for every feature

- [ ] Acceptance criteria written and satisfied.
- [ ] UI has loading, empty, success and error states as applicable.
- [ ] Inputs validated on the server.
- [ ] Authentication and authorization enforced on the server.
- [ ] Data constraints and transaction behavior implemented.
- [ ] Unit/integration/E2E coverage appropriate to risk.
- [ ] Logs are structured and redact sensitive information.
- [ ] No secret or real customer data committed.
- [ ] Lint, typecheck, tests and production build pass.
- [ ] README/system design/decision log updated if implementation choices changed.

## Release gates before accepting production launch

1. All critical customer and admin E2E journeys pass in staging.
2. No cross-customer access to profile, address, cart or order data.
3. No non-admin path can mutate products, inventory, refunds or admin order states.
4. Controlled concurrent checkout proves no overselling.
5. Razorpay signatures/webhooks are validated; duplicates and out-of-order events are harmless.
6. Delhivery Scan Push validation, deduplication and scheduled reconciliation are tested.
7. Failed Inngest functions/notifications can be diagnosed and retried safely.
8. Backup restore procedure is tested or the limitation and recovery plan are explicitly accepted.
9. Monitoring and alert ownership are defined.
10. Load-test report states exact VUs, request rate, think time, route mix, p95/p99, error rate, database pool usage and tested infrastructure. No unsupported capacity claims.

---

# 10. Environment variables and provider readiness

Use `.env.example` with placeholders. Keep values in Vercel/Neon/Upstash/Inngest provider secret stores or local ignored `.env` files.

| Variable | Purpose | Status to track |
|---|---|---|
| `DATABASE_URL` | Neon pooled runtime URL | Required |
| `DIRECT_URL` or provider-supported direct migration URL | Prisma migrations/admin tasks | Required where Prisma/Neon setup needs it |
| `BETTER_AUTH_SECRET` | Better Auth secret | Required |
| `BETTER_AUTH_URL` | Canonical app URL | Required |
| `RAZORPAY_KEY_ID` | Checkout key identifier | Required for payment integration |
| `RAZORPAY_KEY_SECRET` | Server-side Razorpay secret | Required; server only |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook HMAC secret | Required before webhook activation |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL | Required for Redis-backed features |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis token | Required; secret |
| `INNGEST_EVENT_KEY` | Inngest event publishing | Required for production events |
| `INNGEST_SIGNING_KEY` | Inngest function/webhook verification | Required for production functions |
| `DELHIVERY_API_TOKEN` | Delhivery B2C API token | Required for shipping integration |
| `DELHIVERY_BASE_URL` | Environment-specific Delhivery base URL | Required; verify in account portal |
| `DELHIVERY_WEBHOOK_HEADER_NAME` | Configured Scan Push header name | Confirm with Delhivery |
| `DELHIVERY_WEBHOOK_HEADER_VALUE` | Configured Scan Push header value | Secret; confirm with Delhivery |
| `DELHIVERY_PICKUP_LOCATION_NAME` | Registered pickup location | Required for pickup flow |
| `RESEND_API_KEY` | Email provider key | Required for email activation |
| `EMAIL_FROM` | Verified sender address | Required for email activation |
| `TWOFACTOR_API_KEY` | SMS/OTP API key | Required only if SMS is enabled |
| `SMS_TEMPLATE_*` | Approved sender/template settings | Provider/business dependent |
| `CLOUDINARY_*` or `IMAGE_STORAGE_*` | Image storage and upload configuration | Required for production uploads |
| `SENTRY_DSN` | Error monitoring | Recommended |

No secrets may use the `NEXT_PUBLIC_` prefix. Use distinct credentials for local, preview/staging and production.

---

# 11. AI agent execution prompts

Use one prompt at a time. The agent must follow the day sequence and report evidence.

## Prompt A — Start a day

```text
You are implementing the Toy Store E-commerce Platform.
Read Toy_Store_Ecommerce_System_Design.md and Toy_Store_2_Week_AI_Agent_Execution_Plan.md.
We are executing Day N. Do not implement tasks from later days unless required by a dependency.
First inspect the repository and report:
1. Existing structure and relevant files.
2. Planned files to add/change.
3. Dependencies and assumptions.
4. Any unresolved business/provider decisions that block the task.
Then implement the Day N tasks, add/update tests, run lint, typecheck, tests and build, and report exact results.
Preserve the architecture and invariants. Do not invent provider payloads or business policies.
```

## Prompt B — Review a completed day

```text
Review today's implementation against the Day N deliverables and acceptance criteria in the execution plan.
Do not add features. Inspect code and tests for:
- Architecture drift.
- Missing server-side validation or authorization.
- Database integrity, constraints, transactions and idempotency.
- Sensitive data exposure or secret leakage.
- Missing loading/error/empty UI states.
- Missing tests or undocumented assumptions.
Run the relevant checks and produce a pass/fail checklist with file references and remediation tasks.
```

## Prompt C — Integration review between developers

```text
Compare the frontend and backend/service implementation for the current feature.
Verify route/action names, request and response DTOs, validation schemas, status enums, error codes and loading states agree.
Do not duplicate business logic in the client. Confirm authorization and ownership checks happen in server code.
Add contract tests for any mismatch and summarize changes required from each developer.
```

## Prompt D — Final release review

```text
Perform a release-readiness review using Section 9 of the execution plan and the release gates in the System Design RFC.
Do not claim production-ready or 10,000-user capacity without executed evidence.
Run or inspect tests, migrations, provider sandbox checks, security cases, backup/restore evidence, monitoring and load-test reports.
Classify blockers as Critical / High / Medium / Low and recommend GO or NO-GO with evidence.
```

---

# 12. End-of-day status template

The AI agent and both developers should update this file or a separate `docs/implementation-status.md` at the end of every day.

```markdown
## Day N — YYYY-MM-DD

### Completed
- [x] Task and evidence (commit/PR/test)

### In progress
- [ ] Task and remaining work

### Blocked / decisions required
- Question, owner and required-by date

### Checks executed
- lint:
- typecheck:
- unit/integration tests:
- E2E:
- build:

### Risks discovered
- Risk, impact and mitigation

### Next day handoff
- Files/modules ready
- Contracts or schemas changed
- Follow-up tasks
```

---

# 13. Final project handover checklist

- [ ] Source repository has a clean `main` branch and useful commit history.
- [ ] `README.md` explains local setup, test commands and deployment.
- [ ] `Toy_Store_Ecommerce_System_Design.md` reflects all approved architecture changes.
- [ ] `docs/DECISIONS.md` records guest checkout, COD, tax/invoice, return/refund, Delhivery and messaging decisions.
- [ ] Prisma migrations are committed and reproducible.
- [ ] `.env.example` is complete and contains no real secrets.
- [ ] Vercel preview and production environments are documented.
- [ ] Neon branches, pooling, migrations and backups are documented.
- [ ] Upstash and Inngest configurations are documented.
- [ ] Razorpay sandbox/live switch and webhook setup are documented.
- [ ] Delhivery B2C entitlement, staging/production token, pickup location and Scan Push configuration are documented.
- [ ] Resend sender and 2Factor sender/template/DLT requirements are documented.
- [ ] Admin guide explains product, stock, order, shipment, NDR and notification workflows.
- [ ] Known limitations, incomplete features and operational cost assumptions are handed over.
- [ ] Test report and any load-test report are attached or linked.

---

# 14. Final note to the AI agent

This plan optimizes for a complete, maintainable MVP in two weeks, not for maximum feature count. Prioritize data integrity, authentication/authorization, correct payment handling, safe inventory reservation, and truthful shipment state over visual flourishes. If time becomes constrained, reduce optional features (guest cart, coupons, advanced NDR actions, analytics, WhatsApp) rather than weakening security, payment verification, inventory transactions, tests or recovery behavior.

**The authoritative architectural invariants are in `Toy_Store_Ecommerce_System_Design.md`. This execution plan sequences their implementation; it does not replace the system design.**
