---
title: "Toy Store E-commerce Platform - System Design RFC"
document_id: "TSE-SD-001"
version: "1.1"
status: "Proposed design - updated carrier and deployment decisions"
owner: "Two-person development team"
last_updated: "2026-12-02"
source_file: "Toy_Store_Ecommerce_System_Design(1).pdf"
source_pages: 24
conversion: "Markdown conversion of source PDF, updated with confirmed project decisions and Delhivery B2C integration design"
---

# Toy Store E-commerce Platform
## System Design RFC / Engineering Design

> A practical, scalable full-stack architecture for a single-store online toy shop serving customers in India.

## Revision notes (v1.1 - 2 December 2026)

This revision records the decisions made after the original PDF design was prepared:

- **Logistics partner:** Delhivery B2C is the selected logistics partner. The carrier adapter, APIs, tracking webhook, pickup process, NDR handling, tests, environment variables and documentation references have been updated accordingly.
- **Production hosting and data:** Vercel is the planned Next.js host; Neon is the PostgreSQL provider; Upstash is the Redis provider. Docker Compose remains useful for local development and repeatable tests.
- **Notifications:** Resend is the planned transactional email provider and 2Factor is the planned SMS/OTP provider. Provider onboarding, sender/template approvals, DLT requirements and pricing must be confirmed with the business/provider before production.
- **Background processing:** Inngest is the preferred job runner for a Vercel deployment. BullMQ should only be used if the team separately hosts a persistent worker process; Vercel Functions are not long-running BullMQ workers.

The original source PDF remains the basis for the rest of the design. Provider-specific details in this revision are based on Delhivery's current official B2C developer portal and help documentation. Account-specific entitlements and exact request schemas must be verified in the retailer's authenticated Delhivery Client Developer Portal before implementation.

## AI-agent usage notes

- This file is a conversion of a **proposed system design**, not proof that the system has been built or load-tested.
- Preserve the architecture decisions and non-negotiable invariants in this RFC when implementing the application.
- Do not silently resolve the open decisions in Section 17; ask the project owner or record an explicit decision.
- Primary architecture: Next.js App Router modular monolith with Better Auth; no separate Express API is required for the initial release.
- Current provider decisions: Vercel for Next.js hosting, Neon PostgreSQL with Prisma, Upstash Redis, Delhivery B2C APIs for shipping, Razorpay for payments, Cloudinary for product images, Resend for transactional email, and 2Factor for SMS/OTP (subject to account onboarding and template compliance).
- Use Inngest for retryable background functions and scheduled reconciliation when deploying the web application on Vercel. Do not run a long-lived BullMQ worker inside Vercel Functions. BullMQ remains an alternative only if a separate persistent worker host is deliberately added.
- PostgreSQL is the durable source of truth for customer/business records, order prices, payment state and inventory. Redis is never authoritative for stock, orders or payments.
- Delhivery is the selected logistics partner. Use its B2C API surface, not the B2B/LR API surface. Confirm the retailer's B2C API entitlement, pickup location, staging/production credentials and Scan Push configuration before live integration.
- The 10,000 virtual-user figure is a load-test objective, not a guaranteed capacity or contractual SLA.
- Check current vendor documentation and version compatibility before pinning dependencies or implementing external integrations.
- `<!-- Original PDF page: N -->` comments preserve traceability to the source PDF page.

## Document control

| Attribute | Value |
|---|---|
| Document ID | TSE-SD-001 |
| Version / status | 1.0 / Proposed design |
| Owner | Two-person development team |
| Last updated | 23 November 2026 |
| Scope | Single-store, India-focused toy e-commerce website |
| Primary decision | Next.js full-stack application; no separate Express server |

### Design principle

Build a modular monolith that is simple for two developers to operate, but uses durable data modelling, safe payment and inventory flows, Delhivery shipment lifecycle integration, caching, managed background processing, and a measured path to horizontal scaling.

Prepared as an implementation blueprint. Specific cloud sizing and achievable concurrency must be validated through load testing in a production-like environment.

## Document map

| Section | Contents |
|---|---|
| 1 | Abstract and executive decision |
| 2 | Goals, non-goals and assumptions |
| 3 | Background, actors and requirements |
| 4 | Proposed architecture |
| 5 | Component design |
| 6 | Functional design |
| 7 | Data model and storage design |
| 8 | API and integration contracts |
| 9 | Critical request lifecycles |
| 10 | Consistency, idempotency and recovery |
| 11 | Caching, performance and scale strategy |
| 12 | Security and privacy |
| 13 | Operational readiness and observability |
| 14 | Deployment and DevOps |
| 15 | Testing and launch acceptance |
| 16 | Two-person delivery plan |
| 17 | Risks and open decisions |
| 18 | Decision record and next steps |
| Appendix A | Suggested repository structure |
| Appendix B | Environment configuration checklist |
| Appendix C | Official technical references |

### How to use this document

Treat this as the baseline design. Resolve the open product and operational decisions in Section 17 before implementation, then keep API contracts, database migrations, and this document in sync as the system evolves.

---

<!-- Original PDF page: 3 -->
## 1. Abstract and executive decision

This document defines the architecture for a single-store toy e-commerce website serving customers in India. The system supports customer registration and profiles, a searchable product catalog, a persistent shopping cart, checkout, online payment processing, order management and tracking, customer notifications, and an administrator dashboard for store operations.

The recommended implementation is a modular monolith built with Next.js App Router and TypeScript. Better Auth is integrated inside the Next.js application and owns identity, credentials, and sessions. Application services handle catalog, inventory, cart, checkout, payments, orders, Delhivery shipping, and notifications. Neon PostgreSQL is the durable source of truth; Prisma is the data-access layer; Upstash Redis supports distributed rate limits and selective shared caching; Inngest runs retryable asynchronous functions and scheduled reconciliation jobs in a Vercel-compatible way. Vercel hosts the Next.js application. Docker Compose provides a reproducible local development and test environment.

> **Architecture Decision**

Do not deploy a separate Express API for the initial release. Use Next.js Route Handlers and Server Actions at the application boundary, backed by explicit domain-service and data-access modules. A separate worker process is acceptable for background jobs; it is not a second customer-facing API.

This design is intentionally not a microservices architecture. The expected shop profile does not justify independent business services, service discovery, distributed transactions, or the operational burden of multiple APIs. The modular boundaries leave room to extract a service later if measured constraints justify it.

### Executive decisions

| AREA | DECISION | RATIONALE |
| --- | --- | --- |
| Application | Next.js App Router, TypeScript, Node.js runtime | One codebase and deployable application for storefront, admin, auth, and application endpoints. |
| Authentication | Better Auth in Next.js | Avoid custom credential/session implementation; use maintained auth flows and server-side session checks. |
| Database | PostgreSQL + Prisma | Relational integrity and transactions fit orders, line items, inventory, payments, and addresses. |
| Cache / jobs | Upstash Redis + Inngest | Redis supports shared rate limits/cache; Inngest handles retries and scheduled jobs without a long-lived worker inside Vercel. |
| Payments | Razorpay Orders API + Checkout + webhooks | Payment state is confirmed server-side; fulfilment waits for captured payment. |
| Shipping | Delhivery B2C APIs + Scan Push webhooks | Use serviceability, manifestation, labels, pickup, tracking, NDR and reconciliation APIs; do not build courier infrastructure. |
| Deployment | Vercel + Neon + Upstash; Docker Compose for local development | Managed Next.js deployment and managed stateful services; size and regions must be validated. |
| Messaging | Resend email + 2Factor SMS/OTP | Provider adapters keep templates, consent and provider-specific details out of domain logic. |
| Scale | Design for horizontal web replicas; test a 10,000-VU workload | Concurrency is a validated capacity target, not a framework guarantee. |

## 2. Goals, non-goals and assumptions

### 2.1 Goals

- Provide a reliable, mobile-friendly storefront with product discovery, product details, cart, checkout, and order history.
- Provide secure customer registration, login, session handling, profile and address management using Better Auth.
- Provide an administrator interface for product, category, image, inventory, order, promotion, and shipment management.
- Protect order and inventory integrity during concurrent checkout attempts; prevent overselling.

<!-- Original PDF page: 4 -->
- Integrate payment and shipping providers through authenticated server-to-server APIs and webhooks.
- Keep the application maintainable by a two-person team and avoid premature microservices.
- Provide a measured scaling path, including the ability to run multiple stateless Next.js instances behind a load balancer.
- Provide monitoring, backups, security controls, automated tests, and a repeatable Docker-based workflow.
### 2.2 Non-goals for the initial release

- Native iOS or Android applications.
- Multi-vendor marketplace, seller onboarding, commissions, or seller payouts.
- Multiple warehouses, advanced warehouse management, or complex stock transfers.
- International storefronts, multi-currency pricing, or international shipping.
- Microservices, Kubernetes, event streaming platforms, or a dedicated search cluster at launch.
- Personalized recommendation engines, loyalty programs, subscriptions, or AI shopping assistants.
- Building a payment gateway, courier network, or in-house email delivery platform.
### 2.3 Working assumptions

| ASSUMPTION | BASELINE |
| --- | --- |
| Business model | One toy retailer, one storefront, one administrative team. |
| Market | India-first; INR pricing; Indian delivery addresses and payment methods. |
| Inventory | One logical stock location initially. Variants/SKUs are tracked individually. |
| Customer access | Guest browsing; account required at checkout by default unless guest checkout is explicitly chosen. |
| Payments | Razorpay for online payments. Cash on delivery is an open product decision. |
| Shipping | Delhivery B2C is the selected logistics partner; confirm account API access, pickup locations, serviceability, rate card, Scan Push configuration and production token before launch. |
| Images | Cloudinary or S3-compatible object storage; store metadata/URLs, not binary images in PostgreSQL. |
| Email / SMS | Resend is the planned transactional email provider; 2Factor is the planned SMS/OTP provider. WhatsApp is not in the initial scope unless separately approved. |
| Traffic target | A 10,000 concurrent virtual-user scenario is a performance-test objective, not an assumed production load or SLA. |

## 3. Background, actors and requirements

The store needs the core capabilities of a conventional online retailer, but its operational footprint is small enough to be served by a single application boundary. The main engineering risks are not microservice scale; they are payment correctness, inventory concurrency, secure administration, database connection management, third-party dependency failures, and predictable deployment.

### 3.1 Actors

| ACTOR | RESPONSIBILITIES |
| --- | --- |
| Guest visitor | Browse categories and products, search/filter, view product availability and prices, manage a temporary cart if guest carts are enabled. |
| Customer | Register/sign in, manage profile and addresses, maintain cart, place orders, pay, view order history and shipment progress. |
| Administrator | Manage products, categories, brands, images, price, promotions and inventory; review orders, refunds, shipment states and notifications. |
| Payment provider | Create payment orders, run checkout, report payment state by callback/webhook, support status reconciliation. |
| Shipping provider | Create shipments, return tracking identifiers, publish shipment status updates. |

<!-- Original PDF page: 5 -->
| ACTOR | RESPONSIBILITIES |
| --- | --- |
| Background job functions | Inngest functions send notifications, generate invoices, expire stock reservations, process outbox events and reconcile stale payment/shipping state. |

### 3.2 Functional requirements

| ID | REQUIREMENT | ACCEPTANCE SUMMARY |
| --- | --- | --- |
| FR-01 | Authentication and profiles | Customer can register, verify email, sign in/out, reset password, maintain profile and addresses. |
| FR-02 | Catalog administration | Admin can create, update, publish, archive products, variants, categories, brands, images and attributes. |
| FR-03 | Product discovery | Visitors can browse, search, filter, sort and paginate products. |
| FR-04 | Cart | Customer can add, update, remove and persist cart items; price/stock is revalidated before checkout. |
| FR-05 | Checkout | Customer selects address and delivery option, applies eligible coupon, sees authoritative total and creates an order. |
| FR-06 | Payments | Server creates payment order, verifies checkout callback and webhook, records payment status, handles failures/refunds. |
| FR-07 | Orders | Customer can view order history/detail; admin can process, cancel, refund or update permitted order states. |
| FR-08 | Shipping/tracking | Shipment is created through provider integration; tracking events update the order timeline. |
| FR-09 | Notifications | Transactional order, payment, dispatch, delivery and account messages are sent asynchronously. |
| FR-10 | Admin operations | Admin-only workflows are protected by server-side authorization and recorded in an audit trail. |

### 3.3 Non-functional requirements

| AREA | DESIGN REQUIREMENT |
| --- | --- |
| Availability | Degrade gracefully when external payment, email or shipping systems are delayed; preserve customer/order state. |
| Performance | Use CDN and cache for public product content; paginate all catalog and admin lists; measure p95 and p99 latency. |
| Consistency | PostgreSQL is authoritative for orders, prices used in an order, payments, and inventory. |
| Security | Secure sessions, least privilege, server-side authorization, input validation, webhook verification, secret isolation. |
| Scalability | Stateless Next.js instances; managed database pooling; externalized cache/queue where required. |
| Maintainability | Modular domain boundaries, typed contracts, migrations, CI, linting, tests, documented environment configuration. |
| Recoverability | Automated database backups, point-in-time recovery where available, retryable jobs, payment reconciliation. |
| Accessibility | Semantic controls, keyboard support, form labels, readable contrast and accessible status messages. |

<!-- Original PDF page: 6 -->
## 4. Proposed architecture

Figure 1. Logical architecture. The Next.js application is the only customer-facing application service; the worker is an asynchronous process using shared domain code.

### Figure 1 - Logical architecture (diagram transcription)

```mermaid
flowchart TD
  U[Customers and store administrators] --> CDN[CDN / WAF / TLS<br/>Static assets and image delivery]
  CDN --> APP[Next.js App Router - Node.js runtime<br/>Storefront, Admin UI, Server Components, Route Handlers, Server Actions, DAL]
  APP --> AUTH[Better Auth<br/>Sign-in, registration, sessions, verification]
  APP --> DB[(Managed PostgreSQL + Prisma<br/>Users/auth, catalog, inventory, carts, orders, payments, shipments, audit/outbox)]
  APP --> REDIS[(Upstash Redis<br/>Distributed rate limits, optional shared cache)]
  APP --> JOBS[Inngest<br/>Notifications, invoices, expiry, reconciliation]
  JOBS --> DB
  APP --> EXT[External providers<br/>Razorpay, Delhivery B2C, Cloudinary, Resend, 2Factor]
  JOBS --> EXT
  EXT -. verified provider callbacks / webhooks .-> APP
```

### 4.1 Architectural style

Use a modular monolith with explicit domain modules. Each module owns its validation, service logic, data- access functions and tests. Modules call one another through exported service functions rather than reaching into one another’s database internals. A single PostgreSQL database and one deployment boundary keep transactions straightforward.

### 4.2 Request path

1. Browser requests the storefront through a CDN/WAF and TLS termination.
1. Next.js serves static assets and cached public catalog output where safe; dynamic customer areas are rendered per request.
1. Route Handlers, Server Actions and Server Components call server-only domain services/data-access functions directly. Do not call the application’s own HTTP endpoint from a Server Component just to reach the same server.
1. Better Auth handles authentication endpoints and session validation; application authorization checks are performed again at every protected data/mutation boundary.
1. Prisma queries PostgreSQL. Redis is used for queue/rate-limit/shared-cache concerns, not as the durable business database.
1. External provider calls are made server-side. Webhooks enter dedicated Route Handlers, are verified, persisted, and processed idempotently.
1. Inngest functions process non-critical and retryable side effects after durable state has been written.
### 4.3 Trust boundaries

| Boundary | Trust rule |
| --- | --- |
| Browser → Next.js | All values from the browser are untrusted, including user IDs, price, discount, stock, order IDs and role claims. |
| Next.js → PostgreSQL | Only server-only modules access the database. Use parameterized ORM/raw SQL operations and least-privilege credentials. |
| Next.js → provider APIs | API credentials remain in server environment variables; validate outbound payloads and apply timeouts. |
| Provider → webhook route | Verify provider-specific signatures/tokens or the explicitly configured shared header before trusting payloads; for Delhivery Scan Push, confirm the exact header/auth method with the account team and do not assume HMAC. Deduplicate events; do not rely on source IP alone. |
| Inngest functions → providers | Use bounded concurrency, retries with backoff, idempotent job handlers and alerting for exhausted functions. |



## 5. Component design

### 5.1 Next.js application

Use the App Router and Node.js runtime for routes that need Prisma, Better Auth, payment SDKs or Node packages. Prefer Server Components for public product/category pages and server-side data loading. Use Client Components only for interaction such as filter controls, cart widgets, address forms and payment UI. Use Server Actions for same-application form/mutation workflows when their semantics fit; use Route Handlers for public HTTP contracts, payment/shipping webhooks, and endpoints that need explicit request/response handling.

- Server Components should call domain services/data-access functions directly, not perform a fetch to the same Next.js deployment.
- Keep Prisma, Better Auth server configuration, provider SDKs, secrets and business services in server-only modules.
- Do not cache responses containing sessions, addresses, cart contents, payment state, order detail or admin data.
- Protect server actions as public mutation endpoints: validate input, authenticate, authorize, and re-check business invariants inside each action.
### 5.2 Better Auth

Better Auth is the sole identity/session system. Mount it at `/api/auth/[...all]` using the supported Next.js handler integration. Use the PostgreSQL adapter and let Better Auth own its user, session, account and verification persistence. Extend the user schema for the store’s role and profile fields only through supported Better Auth/Prisma schema mechanisms; do not create a competing password/session system.

| AREA | DESIGN |
| --- | --- |
| Login methods | Email/password for launch; email verification and password reset enabled. Google sign-in may be added if desired. |
| Sessions | Database-backed sessions initially; secure HttpOnly, Secure (production), SameSite cookies and appropriate expiry/rotation settings. |
| Authorization | Customer and Admin roles. Role assignment is server-controlled; never accept role from sign-up payload. |
| Admin protection | Require authenticated admin role for every admin read/write. Add MFA/passkey policy for admin accounts if supported and practical. |
| Proxy behavior | Proxy may do optimistic redirects based on a session cookie. It is not the security boundary; page, action and data-access checks must validate the session. |
| Redis sessions | Not required at launch. Introduce only after reviewing Better Auth secondary-storage semantics and the operational need. |

> **Version Compatibility Check**

The current Better Auth Prisma adapter documentation describes a Prisma 7 setup and notes that Prisma ORM 8 is not supported by that adapter at the time of verification. Pin a verified Better Auth + Prisma version pair, run migrations and integration tests, and upgrade only after the adapter documentation confirms compatibility.

<!-- Original PDF page: 8 -->
### 5.3 Domain/service layer

The application’s core logic lives in server-only modules, independent of page components. Route Handlers and Server Actions are thin transport adapters. Each service validates the actor and input, applies business rules, calls a repository/data-access function, and returns a safe DTO.

| MODULE | OWNED RESPONSIBILITIES |
| --- | --- |
| authz | Session lookup, role checks, access policy helpers. |
| catalog | Product, variant, category, brand, image, price, status and public listing rules. |
| inventory | Availability, reservation, release, deduction, adjustment and stock movement audit. |
| cart | Guest/account cart lifecycle, merge, item quantity and price refresh. |
| checkout | Address validation, shipping quote, coupon eligibility, totals and order creation. |
| payments | Razorpay order creation, signature verification, payment status, refunds and reconciliation. |
| orders | Order state machine, history, cancellation rules, customer/admin order views. |
| shipping | Shipment creation, provider mapping, tracking events and exception handling. |
| notifications | Template selection, preference/consent checks, queue production and delivery status. |
| admin | Product/order operations, audit log and operational views. |

### 5.4 PostgreSQL and Prisma

PostgreSQL is the source of truth. Prisma provides typed queries and schema migrations. Use database constraints, unique keys, foreign keys and transactions; do not rely exclusively on application-level checks. Use a reusable Prisma Client per process. Configure pooled connections for application runtime and a direct connection for migrations if required by the selected provider.

### 5.5 Upstash Redis and Inngest background jobs

Use Upstash Redis for distributed rate limits and optional shared caching. Add catalogue caching only after identifying repeated, expensive reads. If multiple Next.js instances are deployed, choose a shared cache/tag-coordination strategy rather than assuming instance-local caches invalidate one another.

Use Inngest for Vercel-compatible asynchronous work and scheduled functions. Suggested functions/events:

- `notification.send`: order, payment, shipment, delivery and account messages through Resend/2Factor.
- `invoice.generate`: generate or store invoice artifacts after the order is confirmed.
- `inventory.reservation.expire`: release expired stock reservations.
- `shipping.create`: create a Delhivery shipment after the order is eligible for fulfilment.
- `shipping.reconcile`: poll Delhivery for active/stale shipments to recover missed Scan Push events.
- `payment.reconcile`: reconcile stale pending payment attempts with Razorpay.
- `outbox.dispatch`: publish durable outbox events to the corresponding Inngest functions.

Retry transient errors with exponential backoff and bounded attempts; route exhausted jobs to a monitored failed-function process. Make every function idempotent. A retry must not send duplicate invoices, create duplicate Delhivery shipments, duplicate notifications or double-decrement stock. Write an `OutboxEvent` in the same PostgreSQL transaction as the business state change whenever a committed change must reliably trigger background work.

**Vercel constraint:** do not run a long-lived BullMQ consumer inside a Vercel Function. If the team later chooses BullMQ, deploy its persistent worker on a separate host and document the additional operational cost. Inngest is the baseline choice for the Vercel deployment profile in this RFC.
### 5.6 Provider adapters

Wrap Razorpay, Delhivery, image storage, email and SMS providers behind small server-side adapters. Keep provider-specific identifiers and raw response metadata in integration tables, but keep business-domain statuses provider-neutral. This reduces coupling and makes replacement or test doubles easier.

## 6. Functional design

### 6.1 Authentication and customer profile

- Registration: collect name, email, password and required consent; verify email before enabling sensitive account actions if email verification is configured.

<!-- Original PDF page: 9 -->
- Login/logout/password reset: delegated to Better Auth UI client and server endpoints. Return generic errors where needed to reduce account enumeration.
- Profile: store optional contact details and preferences separately from authentication credentials where appropriate.
- Addresses: support multiple saved delivery addresses, recipient name, phone, address lines, city, state and PIN code; mark a default address.
- Privacy: expose only the customer’s own profile, addresses, carts and orders; admin access is purpose- limited and audited.
### 6.2 Product catalogue management

Represent a sellable product separately from its SKU/variant. A product contains its name, slug, description, category, brand, age guidance, highlights, active status and search metadata. Each variant contains SKU, barcode (optional), selectable attributes (for example colour or model), MRP, selling price, tax classification and inventory identity. A product with no selectable options may still have one default variant so checkout always addresses a SKU.

- Admin can create draft products, upload/reorder images, assign categories/brands/attributes, set prices, manage variant SKUs, publish or archive products.
- Product image binaries are stored in Cloudinary or S3; PostgreSQL stores URLs, alt text, sort order and dimensions/metadata.
- Product detail pages show current price, variant selection, age guidance, image gallery, delivery estimate/availability and related items if supported.
- Admin edits invalidate product/category cache tags and update a search vector/index.
### 6.3 Search, filtering and sorting

Use PostgreSQL full-text search for the initial catalogue. Build a weighted search document over product name, brand, category and description; add a GIN index. Use B-tree indexes for common structured filters and sort order. Consider `pg_trgm` for typo-tolerant matching after verifying extension availability and query plans. Do not add Meilisearch until PostgreSQL search quality or latency is measured to be insufficient.

| FILTER / SORT | IMPLEMENTATION |
| --- | --- |
| Text query | PostgreSQL full-text search across name, brand, category and description. |
| Category / brand | Foreign-key filters; index category/brand and active status. |
| Price range | Numeric/ integer minor-unit range with appropriate index based on query plans. |
| Age group / toy type | Normalized attributes or controlled enum/taxonomy; avoid arbitrary unindexed JSON filters for frequent facets. |
| Availability | Derived from inventory; cache only short-lived display hints; always re-check during checkout. |
| Sort | Price ascending/descending, newest, popularity; use deterministic tie-breaker (id) and cursor pagination for deep result sets. |

### 6.4 Shopping cart

Persist authenticated carts in PostgreSQL. If guest cart is enabled, issue a high-entropy opaque cart token in a secure cookie and persist only its hash with the cart. When a guest signs in, merge items by variant and enforce quantity limits. Never trust the price or product status stored in the browser; refresh from the catalogue when rendering and always recalculate at checkout.

### 6.5 Checkout and pricing

1. Read the current cart, product/variant state, active price, tax configuration, coupon eligibility and delivery address on the server.
1. Calculate subtotal, discount, shipping fee, tax and final total server-side using integer minor units (INR paise); never use floating-point money values.
1. Validate PIN code/ship-to coverage and shipping quote through the configured shipping policy/provider.

<!-- Original PDF page: 10 -->
1. Create a pending order with immutable order-item snapshots and a stock reservation in one PostgreSQL transaction.
1. Create the Razorpay order server-side after the transaction commits; persist its provider order ID and payment attempt.
1. If the provider call fails, mark the attempt/order appropriately and release stock reservation through a compensating transaction or expiry worker.
### 6.6 Payments and refunds

Use Razorpay Standard Checkout or the currently supported web integration selected for the merchant account. Create the gateway order server-side using the amount calculated from the database. Store the Razorpay order ID mapped to the internal order/payment attempt. Keep the key secret and webhook secret server-side only. Verify the checkout signature with the server-stored order ID, and verify captured state before fulfilment. Configure payment webhooks and reconcile any state that remains ambiguous.

- Store payment attempts separately from the business order so retries and multiple attempts are auditable.
- Persist webhook event IDs with a unique constraint to make duplicate events harmless.
- Handle webhook events out of order; query the provider for authoritative payment state when event ordering or status is ambiguous.
- Support full/partial refunds only with server-side authorization, provider API response capture, and an auditable refund record.
### 6.7 Delhivery shipping and tracking

The shipping module owns a provider-neutral internal shipment model and a Delhivery-specific adapter. A paid/eligible order is not considered shipped merely because a Delhivery manifestation request was submitted; shipment state advances only after the provider response or subsequent tracking scan confirms the relevant transition.

1. Validate destination pincode serviceability and obtain a shipping estimate where the account's rate configuration supports it.
2. Resolve the registered Delhivery pickup location and create the B2C shipment through the manifestation API. Use the internal order number as the provider reference (50-character maximum) and allow Delhivery to assign the AWB dynamically unless the team has explicitly implemented pre-fetched waybill inventory.
3. Persist AWB, provider order/reference, pickup location, shipment metadata, label reference and manifestation response. Use idempotency/reconciliation around ambiguous timeouts to avoid duplicate manifestations.
4. Generate/download the shipping label and make it available to the admin/packing workflow.
5. If the account uses manual pickups, group ready-to-ship shipments by pickup location and create a pickup request for the required date/slot. If Delhivery auto-pickup is enabled, follow the account's configured flow instead.
6. Receive Scan Push updates at the Delhivery webhook Route Handler. Validate the configured request header/token, validate payload shape, deduplicate the scan, persist the raw/normalized event and return a fast 2xx response after durable acceptance.
7. Process accepted scan events asynchronously: update shipment status, append tracking history, update the order's fulfilment summary when allowed, and enqueue email/SMS notifications.
8. Reconcile active/stale shipments using Delhivery Tracking API because a missed Scan Push may not be manually replayable. Batch up to 50 AWBs per request and throttle to the current documented provider limits.
9. Surface NDR, delivery exception and RTO events in the admin dashboard. Only expose reattempt/reschedule controls when the provider reports an eligible status/action.

Customer tracking page should show the normalized timeline, current status, latest scan time/location, AWB and carrier name. Do not expose internal NSL codes as the primary customer-facing status; show them only in admin diagnostics.

### 6.8 Orders and fulfilment

Keep order status separate from payment status and shipment status. Suggested order states: `PENDING_PAYMENT`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `RETURN_REQUESTED`, `RETURNED`. Payment states: `PENDING`, `AUTHORIZED`, `CAPTURED`, `FAILED`, `PARTIALLY_REFUNDED`, `REFUNDED`. Shipment states are normalized from provider events. Enforce allowed state transitions in the order service.

### 6.9 Notifications

Send transactional notifications asynchronously through provider adapters: verification/password reset (integrated with Better Auth), order placed, payment confirmed/failed, Delhivery shipment manifested/picked up, out for delivery, delivered, NDR/exception, RTO, refund initiated/completed, and relevant admin alerts. Resend is the planned email provider; 2Factor is the planned SMS/OTP provider. Store channel, template, status and provider message ID, but avoid storing unnecessary message payload or sensitive information. Confirm consent, sender IDs, approved templates, DLT requirements and actual per-message pricing before production.

### 6.10 Admin dashboard

- Dashboard summary: orders awaiting processing, low-stock SKUs, recent orders and payment/shipping exceptions.
- Product operations: create/update/archive products, variants, category/brand, images, price and tax metadata.
- Inventory operations: manual adjustments require a reason and produce an inventory movement/audit record.
- Order operations: view order timeline, confirm exceptions, create shipment, cancel within policy, initiate refund and add internal notes.
- Access: admin-only server authorization; separate read and write permissions if more staff roles are introduced.
## 7. Data model and storage design

The following is the logical model. Exact field names and optionality should be finalized in Prisma schema reviews. Use UUID/CUID-style opaque identifiers consistently. Every money field is stored as an integer amount in paise plus an ISO currency code; preserve a price/tax snapshot on order items so historical orders do not change when a product is edited.

<!-- Original PDF page: 11 -->
### 7.1 Core entities

| ENTITY | KEY FIELDS / PURPOSE | NOTES |
| --- | --- | --- |
| User (Better Auth) | id, name, email, emailVerified, image, role, createdAt | Identity record owned by Better Auth; role is server-managed. |
| Session / Account / Verification | Better Auth-managed session, provider account and verification state | Do not duplicate these tables with custom auth models. |
| CustomerProfile | userId, phone, preferences | Optional app-specific customer data. |
| Address | userId, recipient, phone, address lines, city, state, PIN, default flag | User can have multiple; snapshot delivery address onto order. |
| Category | id, parentId, name, slug, active | Supports hierarchical categories. |
| Brand | id, name, slug | Optional brand taxonomy. |
| Product | id, name, slug, description, categoryId, brandId, age range, status | Product-level content; unique slug. |
| ProductVariant | id, productId, SKU, attributes, MRP, sellingPrice, tax class | One sellable SKU per variant; SKU unique. |
| ProductImage | id, productId, variantId?, URL, altText, sortOrder | External image storage; metadata in DB. |
| Inventory | variantId, onHand, reserved, updatedAt, version | Available = onHand - reserved; updated transactionally. |
| InventoryReservation | id, orderId, variantId, quantity, expiresAt, status | Tracks stock held for payment; released or committed once. |
| InventoryMovement | id, variantId, delta, reason, actorId, referenceId | Immutable audit of manual/fulfilment adjustments. |
| Cart / CartItem | id, userId?, guestTokenHash?, variantId, quantity | Unique active cart per user/guest token. |
| Coupon | id, code, type, value, startsAt, expiresAt, usage limits | Server-side eligibility and redemption rules. |
| Order / OrderItem | order status, user, totals; item SKU/name/price/tax/quantity snapshots | Order totals and item snapshots are immutable after placement except audited adjustments. |
| Payment / Refund | provider IDs, amount, currency, status, timestamps | One order may have multiple payment attempts/refunds. |
| WebhookEvent | provider, eventId, receivedAt, signature status, processing status | Unique provider+eventId; minimal/redacted payload or payload reference. |
| Shipment / ShipmentEvent | provider, provider shipment/reference ID, AWB/waybill, pickup location, normalized status, event time, raw status/NSL metadata | For Delhivery, preserve AWB, reference number, NSL code, scan type, location, instructions and provider timestamp. |
| PickupRequest | provider pickup request ID (PUR ID), pickup location, pickup date/slot, status | Pickup is generally grouped by pickup location; account may have auto-pickup enabled. |
| ShippingWebhookEvent | provider, dedupe key, receivedAt, auth result, processing status | Stores accepted Delhivery Scan Push event identity and minimal/redacted payload metadata. |
| Notification | user/order, channel, template, status, provider ID | Delivery tracking; avoid secrets and payment details. |
| OutboxEvent | aggregate ID, event type, payload, createdAt, processedAt | Reliable handoff from DB transaction to Inngest/background processing. |
| AuditLog | actor, action, target, timestamp, request/correlation ID | Admin and sensitive operational actions. |

### 7.2 Key relationships

- User 1:N Address, Order, Notification; User 1:1 or 1:N Cart depending on guest-cart implementation.
- Category 1:N Product; Product 1:N ProductVariant and ProductImage; Brand 1:N Product.
- ProductVariant 1:1 Inventory; ProductVariant 1:N CartItem, OrderItem and InventoryMovement.
- Order 1:N OrderItem, PaymentAttempt, Shipment, Refund and Notification.
- Shipment 1:N ShipmentEvent; Shipment may belong to a PickupRequest, and a PickupRequest may include multiple ready-to-ship shipments from the same pickup location.
- Order 1:N InventoryReservation; reservation rows are linked to variant and expire/release/commit exactly once.
- WebhookEvent/ShippingWebhookEvent and OutboxEvent are operational records with unique identifiers or deterministic dedupe keys and retry/processing state.
### 7.3 Indexes and constraints

| TABLE | INDEX / CONSTRAINT | WHY |
| --- | --- | --- |
| User | Unique normalized email | Prevent duplicate accounts; use Better Auth’s required unique constraints. |
| Product | Unique slug; index status/category/brand | Fast public catalogue filters. |

<!-- Original PDF page: 12 -->
| TABLE | INDEX / CONSTRAINT | WHY |
| --- | --- | --- |
| ProductVariant | Unique SKU; index productId | SKU lookup and variant joins. |
| Inventory | Primary/unique variantId | One inventory balance per sellable SKU in single-location model. |
| CartItem | Unique cartId + variantId | Avoid duplicate lines for same variant. |
| Order | Index userId + createdAt; unique orderNumber | Customer history and admin order lookup. |
| Payment | Unique provider + providerPaymentId where present; index orderId | Prevent duplicate provider mapping and locate attempts. |
| WebhookEvent | Unique provider + providerEventId when provider sends a stable event ID | Idempotent payment/webhook handling. |
| ShipmentEvent / ShippingWebhookEvent | Unique provider event ID when supplied; otherwise deterministic dedupe key (AWB + timestamp + NSL + scan type + location/instruction) | Ignore duplicate Delhivery Scan Push callbacks. |
| Shipment | Unique provider + AWB; index orderId and normalized status | Resolve tracking updates and admin shipment queues. |
| PickupRequest | Unique provider + PUR ID; index pickupLocation + scheduledDate + status | Track grouped pickup requests and operational pickup queues. |
| Search | GIN on search vector; B-tree on common filters/sorts | Reduce repeated full scans; verify with EXPLAIN ANALYZE. |

### 7.4 Inventory invariant

> **Non-Negotiable Invariant**

For every variant: `0 <= reserved <= onHand`. Available stock is `onHand - reserved`. A reservation can transition only once from ACTIVE to COMMITTED or RELEASED. Redis is never authoritative for inventory.

Illustrative conditional stock-reservation statement

```sql
UPDATE "Inventory"
SET "reserved" = "reserved" + $1, "version" = "version" + 1
WHERE "variantId" = $2
AND ("onHand" - "reserved") >= $1
RETURNING "variantId";
```

If the statement returns no row, stock is insufficient. Execute reservation writes, order creation and order-item snapshots in one short PostgreSQL transaction. Avoid holding a transaction open while calling Razorpay or Delhivery.

## 8. API and integration contracts

Use internal domain functions for same-process calls. Server Actions are suitable for UI-driven mutations; Route Handlers are used where a stable HTTP interface is needed, including webhooks and payment callbacks. The following routes are representative public/server contracts; final paths can be aligned with the UI.

| METHOD / PATH | PURPOSE | AUTHORIZATION |
| --- | --- | --- |
| GET /api/auth/[...all] | Better Auth session and auth handlers | Better Auth policy |
| POST /api/auth/[...all] | Better Auth sign-in, sign-up, sign-out, verification flows | Better Auth policy |
| GET /api/products | Paginated catalogue, search, filters, sorting | Public |
| GET /api/products/[slug] | Product details and variants | Public |
| GET /api/categories | Active category tree | Public |
| GET /api/cart | Current customer/guest cart | Customer or guest cart token |
| POST /api/cart/items | Add item to cart | Customer or guest cart token |
| PATCH /api/cart/items/[id] | Change quantity | Owner of cart |
| DELETE /api/cart/items/[id] | Remove cart line | Owner of cart |
| POST /api/checkout | Revalidate cart, calculate total, reserve stock, create pending order/payment attempt | Authenticated customer |

<!-- Original PDF page: 13 -->
| METHOD / PATH | PURPOSE | AUTHORIZATION |
| --- | --- | --- |
| POST /api/payments/razorpay/verify | Verify checkout response signature / reconcile status | Authenticated order owner; server verification |
| POST /api/webhooks/razorpay | Receive payment events | Provider HMAC signature |
| POST /api/webhooks/delhivery/scan-push | Receive Delhivery Scan Push shipment events | Configured Delhivery header/token; exact account configuration must be confirmed |
| POST /api/admin/shipping/delhivery/pickups | Create a pickup request for eligible manifested shipments when manual pickup is enabled | Admin |
| POST /api/admin/shipping/delhivery/ndr-actions | Submit an eligible Delhivery NDR action (for example, reattempt) | Admin + provider-state validation + audit log |
| GET /api/orders | Customer order history | Authenticated customer |
| GET /api/orders/[id] | Customer order detail and tracking | Order owner or admin |
| POST /api/orders/[id]/cancel | Request cancellation under policy | Order owner or admin |
| POST /api/admin/products | Create product | Admin |
| PATCH /api/admin/products/[id] | Update product | Admin |
| POST /api/admin/inventory/adjustments | Stock adjustment with reason | Admin + audit log |
| POST /api/admin/orders/[id]/refund | Initiate eligible refund | Admin + step-up authorization if configured |

### 8.1 Contract rules

- Validate all request bodies, query parameters and path identifiers with Zod or an equivalent runtime schema.
- Return consistent error envelopes with stable application error codes; do not expose stack traces or database errors.
- Use opaque IDs, pagination limits, deterministic sorting and explicit filtering allowlists.
- Checkout accepts item identifiers/quantities and coupon/address references, not client-calculated totals.
- Use an internal idempotency key for checkout creation; persist the key and result so a repeated request returns the same in-progress order rather than creating duplicates.
- Use API versioning only when an external client or integration contract needs it; keep internal server-action contracts typed.
### 8.2 Delhivery B2C provider operations

| Operation | Internal use | Important rule |
| --- | --- | --- |
| Pincode serviceability | Validate delivery destination before manifestation | Run server-side for each shipment; do not infer serviceability from a previous order. |
| Shipping-cost calculation | Estimate shipping charge at checkout/admin | Treat as an estimate subject to account rate-card configuration; staging may not return production charge values. Persist the quote inputs and returned estimate. |
| Waybill fetch / manifestation | Assign AWB and create a B2C shipment | Prefer dynamic AWB assignment initially; if pre-fetching, allocate stored waybills once only. |
| Shipment update/cancellation | Correct or cancel eligible shipments | Apply only before provider status/operational state makes the action invalid. |
| Shipping label / documents | Produce packing label or relevant shipment documents | Store provider document reference/URL and access metadata; do not assume a label is available before manifestation. |
| Pickup request creation | Schedule collection from registered pickup location | Use only if account is not auto-pickup; request applies to ready-to-ship shipments at a pickup location. |
| Tracking API | Reconcile latest status and scan history | Up to 50 AWBs per request and 750 requests per 5 minutes per current B2C FAQ; throttle and re-check provider limits. |
| Scan Push webhook | Receive each shipment scan as a push event | Provider must configure endpoint and optional header; missed scans require Tracking API reconciliation. |
| NDR API | Take permitted actions on eligible NDR shipments | Validate current NSL/status and allowed action; use shipment update API for shipment detail edits. |

The authenticated Client Developer Portal is the source of truth for exact staging/production URLs, required request fields, response schemas, token setup and account-specific validation rules. Use the B2C API documentation, not B2B/LR examples.

### 8.3 Example product query

GET /api/products?q=remote+car&category=vehicles&minPrice=50000&maxPrice=200000&sort=price_asc&page=1&pageSize=24

Response (illustrative): { "items": [{ "id": "...", "slug": "...", "name": "...", "pricePaise": 129900, "currency": "INR", "available": true, "imageUrl": "https://..." }], "page": 1, "pageSize": 24, "total": 87 }

## 9. Critical request lifecycles

### 9.1 Browse and search

1. Browser requests a category/product page.
1. Next.js resolves a cached or dynamic product DTO from the catalog service.
1. Catalog service queries PostgreSQL using indexed filters or full-text search; cache only public fields and only for a controlled TTL/revalidation window.
1. Product response includes price and an availability hint. It does not reserve stock.
1. Admin publishes or edits a product; the service commits the database update and revalidates catalog tags/search metadata.

<!-- Original PDF page: 14 -->
### 9.2 Checkout and payment

Figure 2. Checkout and payment sequence. Provider callbacks and webhooks are both verified; fulfilment depends on confirmed captured payment.

### Figure 2 - Checkout and payment lifecycle (diagram transcription)

```mermaid
flowchart TD
  A[Customer submits checkout] --> B[Server re-reads cart, prices, coupon and address]
  B --> C[PostgreSQL transaction: create pending order and line snapshots; reserve stock conditionally]
  C --> D[Create Razorpay Order server-side; persist provider order ID and payment attempt]
  D --> E[Customer completes hosted Checkout]
  E --> F[Verify callback signature server-side; webhook validates raw body and HMAC signature]
  F --> G[Idempotent payment event processing; confirm captured state; update order and inventory]
  G --> H[Outbox / Inngest functions: confirmation, invoice, Delhivery shipment creation]
  H --> I[Customer sees confirmed order; tracking updates arrive through Delhivery Scan Push webhook]
```

### 9.3 Stock reservation and expiry

A stock reservation is created when a pending order is created. The reservation has an expiry time and state. A worker periodically finds expired ACTIVE reservations, locks each reservation/order in a short transaction, releases reserved quantity and marks the reservation RELEASED. If payment is captured before expiry, a transaction reduces on-hand and reserved balances and marks the reservation COMMITTED. Duplicate expiry jobs or webhooks observe the terminal state and do nothing.


<!-- Original PDF page: 15 -->
### 9.4 Delhivery shipping and tracking

1. After an order is eligible for fulfilment, validate destination pincode serviceability and confirm the registered pickup location.
1. Manifest the B2C shipment with Delhivery. Prefer dynamic AWB assignment by leaving the waybill field blank unless pre-fetched waybill inventory has been implemented. Store the AWB and provider reference.
1. Generate the shipping label and make it available to the store's packing process.
1. If the account is not on auto-pickup, group ready-to-ship shipments by pickup location and create a pickup request for the required date/slot. Store its PUR ID and status. Do not create one pickup request per shipment by default.
1. Delhivery Scan Push sends scan events to `POST /api/webhooks/delhivery/scan-push`. Validate the configured authentication header/token and payload shape; persist the event/dedupe key before returning success.
1. Process the event asynchronously: map raw status/NSL to the internal shipment state, append the timeline event, update the order fulfilment summary only through allowed transitions, and enqueue customer/admin notifications.
1. Run scheduled Tracking API reconciliation for active or stale shipments. This is required because Delhivery's FAQ states missed Scan Push events cannot necessarily be manually re-pushed.
1. Surface NDR, delivery exceptions and RTO in the admin dashboard. Execute NDR actions only for provider-eligible statuses and keep audit history.

**Provider lifecycle mapping:** Delhivery documents B2C order/shipment states including `Pending`, `Ready to Ship` (manifested/AWB generated), `Ready for Pickup`, `In Transit`, `Out for Delivery`, `Delivered`, `In Transit RTO` and `Returned RTO`. Preserve exact provider status/NSL and timestamp. Map to customer-friendly statuses; do not expose every NSL code directly to customers.

**Scan Push fields:** Store available fields such as `AWB`, `ReferenceNo`, `NSLCode`, `ScanType`, `Status`, `StatusDateTime`, `StatusLocation`, `Instructions` and `PickUpDate`. `ScanType=UD` represents forward movement; `ScanType=RT` represents reverse movement according to Delhivery's B2C FAQ.

**Pickup behaviour:** Pickup requests are associated with a pickup location and may cover multiple manifested shipments. The Delhivery account may have auto-pickup enabled, in which case the manual pickup-request API should not be called unless the account team instructs otherwise.

### 9.5 Admin catalogue update

Admin submits product changes. Server validates admin role and payload; image assets are uploaded to the image provider; the catalog transaction writes product/variant/image metadata and audit log. After commit, revalidate affected Next.js tags and enqueue any search/index refresh. Never make a long external image upload while a database transaction is open.

## 10. Consistency, idempotency and recovery

| Scenario | Required behavior | Implementation |
| --- | --- | --- |
| Two customers buy the last unit | Only one checkout reserves it; the other receives an out-of-stock response. | Conditional `UPDATE` or `SELECT FOR UPDATE` inside a short PostgreSQL transaction; enforce the inventory invariant. |
| Customer double-clicks checkout | Return the same pending order/payment attempt when the idempotency key matches. | Persist the checkout idempotency key with a unique constraint and result reference. |
| Razorpay webhook delivered twice | The second delivery creates no second fulfilment, stock movement or notification. | Unique provider event ID; transactional processing marker; idempotent state transition. |
| Webhook events arrive out of order | Do not regress a captured payment to failed based on an older event. | Use explicit state-transition rules and fetch provider state when ambiguous. |
| Payment succeeds but browser closes | The order still becomes paid and is fulfilled correctly. | Webhook is authoritative for automation; payment reconciliation checks stale pending attempts. |
| Inngest unavailable after order commit | The order is durable; the side effect is eventually re-enqueued. | Write `OutboxEvent` in the same database transaction; scheduled dispatcher retries publishing. |
| Email/SMS provider unavailable | The order flow succeeds; notification remains pending/retryable. | Inngest retry with backoff; failed-function alert and controlled manual retry. |
| Delhivery Scan Push duplicated | The tracking timeline contains one logical scan event. | Provider event ID if supplied; otherwise deterministic dedupe key derived from AWB, status timestamp, NSL code, scan type and scan location/instruction. |
| Inngest function retries after interruption | The function may run again without duplicating the external effect. | Function idempotency key and persisted side-effect state; bounded retry. |

### 10.1 Order and payment state rules

- Payment state and order state are separate state machines. A payment can fail while an order remains pending or be retried with a new payment attempt.
- Do not mark an order paid based only on a client redirect or browser success callback. Verify the signature and confirm captured state according to the provider flow.
- Do not create a Delhivery shipment or send an order-confirmed/dispatch notification until payment and stock commitment satisfy the fulfilment rule.
- Cancellation/refund transitions must record actor, reason, provider refund ID, amount and result. Partial refunds require item/amount-level business rules.

<!-- Original PDF page: 16 -->
## 11. Caching, performance and scale strategy

### 11.1 Caching policy

| DATA | CACHE POLICY | INVALIDATION / SAFETY |
| --- | --- | --- |
| Product/category public content | Next.js server/data cache or ISR with explicit tags and TTL. | Admin product/category mutation revalidates affected tags. Public fields only. |
| Product images/static assets | CDN with immutable/versioned asset URLs. | New image version gets new URL; do not overwrite cached assets in place. |
| Search results | Short cache only if query volume/benefit warrants; otherwise use indexed PostgreSQL queries. | Invalidate on product publish/price/category change; ensure pagination/filter keys are complete. |
| Cart | Dynamic; optionally cache small fragments only after profiling. | PostgreSQL is source of truth; refresh prices and stock at checkout. |
| User profile/address/order | Never shared-cache. | Private/no-store response policy; verify owner/admin on every request. |
| Inventory balance | Do not trust a cache for checkout decisions. | Read/update authoritative PostgreSQL state in a transaction. |
| Payment/webhook state | Never cache as authoritative. | Persist provider IDs/events and query provider when status is ambiguous. |

### 11.2 Redis usage

- Distributed rate-limit counters for login, password reset, coupon checks and checkout attempts.
- Optional hot catalogue cache only if profiling demonstrates repeated expensive queries.
- Optional shared Next.js cache backend/tag coordination when multiple app instances are deployed and the selected Next.js cache model requires it.
- No permanent order, user, payment or stock state is stored only in Redis.

Inngest, not Redis/BullMQ, is responsible for background function execution, retries and scheduling in the Vercel deployment profile.
### 11.3 Database performance

- Use Neon's pooled PostgreSQL connection string for Vercel runtime traffic; use a direct/unpooled connection for schema migrations when required by the selected Prisma/Neon setup.
- Reuse one Prisma Client per runtime process; keep connection limits conservative across Vercel function concurrency and Inngest functions, not per process in isolation.
- Add indexes to match actual filters and joins; validate with EXPLAIN (ANALYZE, BUFFERS) on representative data.
- Paginate every catalogue/admin list and cap page size. Prefer cursor pagination for deep or rapidly changing lists.
- Keep transactions short; never call Razorpay, Delhivery, Resend, 2Factor or Cloudinary while holding a database transaction open.
- Use timeouts and bounded concurrency for provider APIs and background workers.
### 11.4 10,000 concurrent-user objective

> **Important Capacity Qualification**

10,000 concurrent visitors is not the same as 10,000 requests per second, and neither Next.js nor a database choice guarantees a capacity number. Treat 10,000 concurrent virtual users as a test objective with a defined browsing/checkout mix. Final capacity depends on page cache hit rate, request rate, data size, database plan/pool, instance CPU/memory, provider limits and test results.

<!-- Original PDF page: 17 -->
| STAGE | TEST PROFILE | PURPOSE |
| --- | --- | --- |
| Baseline | 100–500 virtual users with realistic think time | Establish baseline latency, query counts, cache hit rate and error profile. |
| Growth | 1,000–3,000 virtual users; browse/search/cart mix | Find application CPU, pool, query and cache bottlenecks. |
| Target | 10,000 virtual users with explicitly documented think time and traffic mix | Validate the agreed concurrency objective on production- like staging capacity. |
| Spike | Rapid ramp above steady-state load, then recovery | Validate graceful degradation, autoscaling and recovery. |
| Soak | Sustained target/near-target load for 30–120 minutes | Detect leaks, connection exhaustion, queue growth and cache instability. |
| Checkout concurrency | Simultaneous attempts for low-stock SKUs and payment retries | Prove no overselling, duplicate order, double charge or duplicate fulfilment. |

### 11.5 Provisional performance objectives

These are proposed engineering targets for the first load-test plan, not measured results or contractual SLAs. Adjust them after a baseline run and according to the chosen hosting/database tier.

| SIGNAL | PROVISIONAL TARGET | NOTES |
| --- | --- | --- |
| Cached public product/category page | p95 server response/TTFB under 800 ms | Separate CDN cache hit from cache miss; include mobile network perspective in browser tests. |
| Search/catalog API | p95 under 500 ms | With representative catalogue size and common filters. |
| Cart/checkout application work | p95 under 800 ms excluding external gateway time | Measure database transaction time separately. |
| Application error rate | Below 1% during agreed steady-state load | Exclude intentionally injected failures; report 4xx separately from 5xx. |
| Inventory correctness | Zero oversell in controlled concurrency tests | Correctness is a hard gate, not a latency trade-off. |
| Queue health | No unbounded queue growth; age of oldest critical job within agreed budget | Set per-queue lag thresholds and retries. |

## 12. Security and privacy

| CONTROL | REQUIREMENT |
| --- | --- |
| Authentication | Better Auth owns login/session flows. Enforce verified email where appropriate; use secure, HttpOnly, SameSite cookies and HTTPS. |
| Authorization | Check session and role at every protected read/mutation boundary. Never trust UI hiding, Proxy redirects or client role fields. |
| Admin safety | Limit admin accounts; use strong authentication and MFA/passkeys where supported; audit product, inventory, order and refund changes. |
| Input validation | Validate body/query/path input server-side with schemas; normalize email/search input; enforce size limits. |
| CSRF/origin | Use Better Auth/Next.js protections and validate origin/trusted origins for cookie-authenticated mutations. Configure allowed origins narrowly. |
| Rate limiting | Apply Redis-backed limits to login, registration, password reset, search abuse, coupon checks and checkout creation. |
| Payments | Never store card numbers/CVV. Keep Razorpay secrets server-side. Verify checkout signature and webhook HMAC using exact required data/raw body. |
| Webhook safety | Deduplicate events; validate provider-specific token/signature; apply payload size limits and strict schema validation. |
| Secrets | Keep secrets in deployment secret manager/environment, never in Git or NEXT_PUBLIC variables. Rotate on suspected exposure. |

<!-- Original PDF page: 18 -->
| CONTROL | REQUIREMENT |
| --- | --- |
| Logging | Do not log passwords, auth tokens, full addresses, payment secrets or full provider payloads unless strictly required and access controlled. |
| Uploads | Restrict file type, size and dimensions; use signed/direct uploads where suitable; store only approved image URLs. |
| Dependencies | Pin lockfile; automate dependency/security updates; review major upgrades and auth/database adapter compatibility. |
| Data lifecycle | Define retention and deletion for accounts, addresses, logs and provider payloads. Have legal/accounting review for applicable India privacy and tax obligations. |

> **Server Actions Are Endpoints**

Treat every Server Action like a public HTTP endpoint. Authenticate, authorize, validate inputs and enforce business invariants inside it. Do not assume an action is protected because it is only called from a hidden button or server-rendered page.

## 13. Operational readiness and observability

### 13.1 Monitoring

| AREA | METRICS / LOGS | ALERT EXAMPLES |
| --- | --- | --- |
| Web application | Request count, p50/p95/p99 latency, 4xx/5xx, CPU, memory, restart count | 5xx spike, p95 regression, repeated process restarts. |
| Database | Connection pool usage, active connections, query latency, locks, slow queries, storage, replication/backup status | Connection saturation, lock wait rise, storage threshold, failed backup. |
| Upstash Redis / Inngest | Redis availability/latency, function runs, retry count, oldest pending event, failure rate | Redis unavailable, repeated function failures or delayed critical jobs. |
| Payments | Payment success/failure rate, pending payment age, webhook lag, duplicate events, reconciliation mismatches | Unusual fall in captured payments, webhook validation failures, stuck pending order. |
| Delhivery shipping | Manifestation failures, AWB assignment failures, Scan Push delay/failures, pickup request state, stale tracking age, NDR/RTO/exception rates | Shipment creation backlog, webhook authentication failures, untracked active AWBs or unresolved NDR/RTO. |
| Business | Orders/day, conversion funnel, low-stock SKUs, cancellation/refund volume | Unexpected order/stock mismatch or stockout threshold. |

### 13.2 Logging and tracing

- Emit structured JSON logs with timestamp, severity, requestId/correlationId, route/action, duration and safe entity IDs.
- Propagate correlation IDs through checkout, payment callback/webhook, outbox and worker jobs.
- Use Sentry for unhandled application errors; monitor Vercel function errors/duration and Inngest function failures; consider OpenTelemetry-compatible traces as traffic and debugging needs grow.
- Keep a dashboard for payment reconciliation, failed Inngest functions, Delhivery shipment exceptions/NDR and stale AWBs; provide safe retry/reconcile controls restricted to admins.
### 13.3 Backup and recovery

- Use managed PostgreSQL backups and point-in-time recovery if available on the selected plan.
- Define RPO/RTO targets with the store owner; test restore to a separate staging database periodically.
- Back up database and application configuration; object-storage assets need their own lifecycle/versioning or backup policy.
- Redis is rebuildable for cache/rate-limit state. Inngest owns background function retries; monitor delayed/failed functions. The transactional outbox remains the recovery source for critical jobs.

<!-- Original PDF page: 19 -->
## 14. Deployment and DevOps

### 14.1 Environments

| ENVIRONMENT | PURPOSE | DATA / CREDENTIALS |
| --- | --- | --- |
| Local | Developer workflows via Docker Compose and local Next.js dev server. | Seeded dummy data; sandbox payment credentials; mail sink. |
| Preview / staging | Vercel preview deployments, integration tests, Delhivery/Razorpay staging tests and load tests. | Synthetic customer data; separate Neon branch/database, Upstash database and provider test credentials. |
| Production | Live customer traffic and fulfilment. | Vercel Pro, Neon production database, Upstash Redis, Inngest, production Delhivery/Razorpay credentials, restricted secrets and backups. |

### 14.2 Production topology

- Vercel Pro hosts the Next.js App Router application and provides deployment previews, edge delivery and serverless/managed function execution. Keep application handlers stateless and respect Vercel function duration/body-size limits.
- Neon hosts PostgreSQL. Use a pooled connection string for runtime queries and a direct/unpooled connection for migrations when required by the selected Prisma/Neon configuration. Keep Prisma connection limits conservative and align Vercel function region with the Neon database region.
- Upstash Redis provides distributed rate limiting and optional shared cache. Do not use it as the source of truth for orders, payments or inventory.
- Inngest runs background functions and scheduled work (notifications, invoices, reservation expiry, Delhivery shipment creation/reconciliation and payment reconciliation). Do not run persistent BullMQ consumers inside Vercel Functions.
- Cloudinary stores/delivers product images; Resend handles transactional email; 2Factor handles approved transactional SMS/OTP; Razorpay handles payments; Delhivery B2C APIs handle logistics.
- Docker Compose remains the local development/test environment. A separate long-running Docker worker host is only needed if the team later chooses BullMQ instead of Inngest or requires a custom persistent process.
### 14.3 Docker

Use Docker Compose for reproducible local development and integration tests. If a container image is needed for a future self-hosted deployment or separate persistent worker, use a multi-stage Docker build and Next.js standalone output, run as a non-root user, and do not package development dependencies, local secrets or the local database into the image. The baseline Vercel production deployment does not require the team to build or run a self-hosted Next.js container.

`next.config.ts` (illustrative only for a future self-hosted/container deployment; not required for the baseline Vercel deployment):

```typescript
const nextConfig = {
  output: "standalone",
};

export default nextConfig;
```

The local Docker Compose topology should include these services (illustrative only; complete configuration is project-specific):

```yaml
services:
  web:       # Next.js local development process
  postgres:  # local development PostgreSQL, or use a dedicated Neon dev branch
  redis:     # local Redis for rate-limit/cache integration tests
  inngest:   # optional Inngest Dev Server for local function testing
```

Production deployment is Vercel + Neon + Upstash + Inngest; do not assume the local Compose services are deployed to Vercel.

### 14.4 Multi-instance Next.js considerations

- Use the same built artifact/build ID across replicas in a deployment.
- Set a consistent NEXT_SERVER_ACTIONS_ENCRYPTION_KEY across replicas when self-hosting multiple instances.
- Configure shared cache storage and tag invalidation/coordination when cached data must be consistent across instances.
- Keep application instances stateless; do not rely on local memory for sessions, carts, queue state or cross- instance locks.
- Use a reverse proxy/load balancer where self-hosting; enforce body size limits, timeouts and rate controls at the edge.

<!-- Original PDF page: 20 -->
### 14.5 CI/CD

1. On pull request: install from lockfile, lint, typecheck, unit tests, integration tests, build, dependency scan.
1. Vercel creates a preview deployment from the Git integration; run staging smoke tests against the preview URL.
1. Run Neon schema migrations in a controlled CI/release step using the direct migration connection; migrations should be backward-compatible where possible.
1. Run Delhivery staging and Razorpay sandbox checks, Inngest function checks and smoke tests; merge the approved change and promote the production deployment.
1. Keep a rollback path for Vercel deployments and database migrations; prefer additive/expand-contract schema changes.
## 15. Testing and launch acceptance

| TEST LEVEL | COVERAGE | EXAMPLES |
| --- | --- | --- |
| Unit | Pure domain rules | Price calculation, coupon eligibility, order transition, shipping status mapping, role policies. |
| Integration | PostgreSQL/Prisma, Better Auth and Redis interactions | Migrations, cart merge, inventory reservation, transaction rollback, webhook dedupe. |
| API / contract | Route Handlers and external adapters | Validation/error envelopes, auth guard, Razorpay signature, Delhivery manifestation and Scan Push mapping/authentication. |
| End-to-end | Playwright customer/admin journeys | Register, verify, login, browse, add to cart, checkout sandbox, create a Delhivery staging shipment, see AWB and tracking timeline. |
| Security | Auth and abuse controls | Admin route access, IDOR tests, rate limits, origin checks, secret leakage, malformed webhook. |
| Performance | k6 or equivalent load testing | Browse/search mix, 10k VU target profile, spike, soak, concurrent last-unit purchases; avoid generating uncontrolled carrier API traffic during load tests. |
| Recovery | Fault injection / manual drills | Payment provider timeout, duplicate webhook, Inngest function retry, Redis outage, Delhivery missed scan reconciliation, database restore. |

### 15.1 Minimum release gates

- All critical customer journeys pass end-to-end tests on staging.
- No customer can access another customer’s cart, address, profile or order.
- No non-admin user can perform product, inventory, order-state or refund administration.
- Concurrent checkout test proves no oversell for the same last-unit SKU.
- Payment callback/webhook signature tests pass; duplicate and out-of-order webhook tests pass.
- Failed provider calls and queued jobs recover or surface in a monitored terminal-failure state.
- Database backup and restore procedure has been tested; migration and rollback runbook exists.
- Load-test report records exact VU/RPS profile, p95/p99 latency, error rate, cache hit rate, database pool usage and infrastructure sizes.
## 16. Two-person delivery plan

The two developers should work in one repository and agree on the Prisma schema, module contracts, and naming conventions together. The split below is a starting point, not a rigid ownership boundary.

| WORKSTREAM | DEVELOPER A | DEVELOPER B | SHARED CHECKPOINT |
| --- | --- | --- | --- |
| Foundation | Next.js setup, Docker, CI, environment config | UI shell, design system, responsive layout | Repo conventions, lint/typecheck, environments. |
| Identity and data | Better Auth, Prisma schema, roles, session/DAL helpers | Login/register/profile UI, protected navigation | Review schema, trusted origins, access rules. |
| Catalog | Product/category/variant services, inventory admin APIs | Storefront product pages, listing, search/filter UX | Agree catalog DTO and search/query contract. |
| Cart and checkout | Cart/checkout/pricing/reservation services | Cart/checkout forms, address selection and UX | Review totals, idempotency and race-condition tests. |

<!-- Original PDF page: 21 -->
| WORKSTREAM | DEVELOPER A | DEVELOPER B | SHARED CHECKPOINT |
| --- | --- | --- | --- |
| Payment and orders | Razorpay, payment webhook, order state machine | Order history/detail UI and admin order views | Sandbox payment and duplicate webhook test. |
| Shipping and notifications | Delhivery adapter, Scan Push webhook, Inngest functions | Tracking timeline, pickup workflow, NDR exceptions and notification preferences/admin status | End-to-end fulfilment, duplicate/missed scan and retry/reconciliation tests. |
| Release | Deployment, observability, DB backup/migrations | Accessibility, browser QA, performance UX | Load test, security review and go/no-go. |

### 16.1 Working agreement

- Keep one owner per module, require code review from the other developer for auth, payment, inventory and schema changes.
- Write acceptance criteria and API/data contracts before implementing cross-cutting features.
- Use short-lived feature branches and small pull requests; do not commit secrets or generated database dumps.
- Keep `main` deployable; run lint, typecheck and tests before merging.
- Update this document when a decision changes materially.
### 16.2 Suggested milestones

| MILESTONE | DELIVERABLE | EXIT CRITERIA |
| --- | --- | --- |
| M1 - Foundation | Next.js app, TypeScript, Prisma/PostgreSQL, Docker, CI, base layout | Local one-command setup; migrations run; CI green. |
| M2 - Identity and catalog | Better Auth, roles, customer profile, product/variant/category CRUD, image handling, search | Customer/admin flows work; product pages render with metadata; admin authorization tests pass. |
| M3 - Cart and checkout | Persistent cart, addresses, price/tax/shipping calculation, stock reservation, pending orders | Server-calculated total; concurrent stock test passes; idempotent checkout works. |
| M4 - Payments and fulfilment | Razorpay, order lifecycle, Delhivery B2C, Inngest notification/reconciliation functions | Sandbox payment captured; Delhivery AWB created; duplicate Scan Push events harmless; shipment timeline updated. |
| M5 - Launch readiness | Security, monitoring, backups, restore drill, load test and production deploy | All release gates pass; runbooks and owner access confirmed. |

## 17. Risks and open decisions

| RISK / QUESTION | IMPACT | MITIGATION / DECISION REQUIRED |
| --- | --- | --- |
| 10k concurrency assumed without a workload model | Infrastructure may be over- or under-sized; “users” may be confused with RPS. | Define browser/session mix, think time, target RPS and checkout percentage; benchmark staging before making any capacity claim. |
| Better Auth / Prisma major- version compatibility | Auth adapter or migrations may break during upgrades. | Pin known-compatible versions; current docs describe Prisma 7 and note Prisma 8 adapter support is not available in that guide at verification time. |
| Inventory oversell under simultaneous checkout | Refunds, customer trust and operational effort. | Conditional stock reservation in PostgreSQL transaction; hard concurrency test; never use Redis for stock truth. |
| Payment webhook missed, repeated or out of order | Incorrect order state or duplicate fulfilment. | HMAC verification, unique event ID, idempotent handler, provider status reconciliation. |
| Delhivery Scan Push missed/duplicated or account webhook authentication differs | Delayed/missing tracking, duplicate timeline events or spoofed callbacks. | Confirm configured header/auth method with Delhivery; deduplicate by provider ID or deterministic scan key; scheduled Tracking API reconciliation. |
| No agreed returns/refund policy | Order state and customer service gaps. | Define cancellation window, return eligibility, partial refund rules and admin approval flow. |
| Admin account compromise | Fraudulent price/inventory/refund changes. | MFA/passkey for admin, least privilege, audit logs, alert on sensitive actions. |
| External dependencies unavailable | Checkout or communications may stall. | Timeouts, retries, graceful pending states, provider status dashboards and manual recovery runbook. |
| Multi-instance cache divergence | Stale product/price page across replicas. | Shared Next cache/tag coordination or conservative TTL; checkout always reads authoritative values. |

<!-- Original PDF page: 22 -->
### 17.1 Open decisions before implementation

1. Will customers be allowed to check out as guests, or must they create an account before placing an order?
1. Will Cash on Delivery (COD) be supported? If yes, what stock reservation and cancellation policy applies?
1. Which email provider will be used? Is SMS or WhatsApp required for order and delivery notifications?
1. Confirm Delhivery B2C API entitlement, pickup location, auto-pickup setting, pincode coverage, rate card, production credentials and Scan Push configuration.
1. What are the store’s cancellation, return, replacement, refund and damaged-item policies?
1. What GST/HSN, invoice numbering and tax calculation rules apply to each product category? Confirm with the store’s accountant.
1. Will there be one admin role only, or separate inventory/order support roles?
1. What hosting provider, budget, recovery objectives and initial load-test target should be used?
## 18. Decision record and next steps

> **Recommended Decision**

Proceed with a Next.js App Router modular monolith using Better Auth, Neon PostgreSQL, Prisma, Upstash Redis and Inngest. Deploy the Next.js application on Vercel. Integrate Razorpay for payments and Delhivery B2C APIs/Scan Push for shipping and tracking. Use Cloudinary, Resend and 2Factor behind provider adapters. Use Docker Compose for reproducible local development. Do not add a separate Express API or microservices unless measured requirements change.

### Immediate implementation sequence

1. Confirm the open decisions in Section 17, especially guest checkout, COD, returns/refunds, Delhivery account prerequisites/auto-pickup, approved messaging templates and tax rules.
1. Create the repository, Next.js App Router project, lint/typecheck/test setup and Docker Compose development environment.
1. Pin a compatible Next.js, Better Auth, Prisma and Node.js version set; configure Better Auth with PostgreSQL and generate/verify the auth schema.
1. Design and migrate the product, variant, inventory, cart, order, payment, shipment and audit/outbox data model.
1. Implement catalog and admin flows; add search indexes and public cache invalidation.
1. Implement cart, server-side pricing, checkout idempotency and stock reservations before integrating payment.
1. Integrate Razorpay Orders API, callback signature verification and webhook HMAC/idempotency; test payment edge cases.
1. Integrate Delhivery B2C serviceability, manifestation, AWB/label, pickup rules, Scan Push webhook, NDR visibility and scheduled tracking reconciliation; implement Inngest notification/expiry/reconciliation functions.
1. Complete security review, monitoring, backups, restore drill, k6 load tests and production runbooks.

<!-- Original PDF page: 23 -->
## Appendix A. Suggested repository structure

```text
toy-store/
├── src/
│   ├── app/
│   │   ├── (store)/                 # public storefront routes
│   │   ├── (auth)/                  # sign-in, sign-up, reset pages
│   │   ├── account/                 # profile, addresses, orders
│   │   ├── admin/                   # protected store operations
│   │   └── api/
│   │       ├── auth/[...all]/       # Better Auth handler
│   │       └── webhooks/
│   │           ├── razorpay/        # payment webhook
│   │           └── delhivery/       # Delhivery Scan Push webhook
│   ├── components/                 # shared UI components
│   ├── lib/
│   │   ├── auth.ts                 # Better Auth server config
│   │   ├── auth-client.ts          # Better Auth browser client
│   │   ├── prisma.ts               # Prisma singleton
│   │   ├── redis.ts                # Redis connection
│   │   └── env.ts                  # validated environment
│   ├── modules/
│   │   ├── catalog/                # product/category/brand domain
│   │   ├── inventory/              # balances/reservations/movements
│   │   ├── cart/
│   │   ├── checkout/
│   │   ├── orders/
│   │   ├── payments/
│   │   ├── shipping/
│   │   ├── notifications/
│   │   └── admin/
│   ├── server/
│   │   ├── dal/                    # server-only data access
│   │   ├── services/               # business rules/orchestration
│   │   ├── providers/              # Razorpay, Delhivery, Resend, 2Factor, Cloudinary
│   │   └── inngest/                # Inngest client, event schemas and background functions
│   ├── types/
│   └── validation/                # Zod schemas
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── load/
├── Dockerfile
├── compose.yaml
├── .github/workflows/
├── next.config.ts
└── package.json
```

## Appendix B. Environment configuration checklist

| VARIABLE / SECRET | PURPOSE | HANDLING |
| --- | --- | --- |
| DATABASE_URL | Neon pooled PostgreSQL runtime URL | Secret; use Neon pooled endpoint for Vercel runtime queries. |
| DIRECT_URL / DATABASE_URL_UNPOOLED | Direct Neon connection for migrations/admin tasks where required by Prisma version/configuration | Secret; CI/release-step only; never expose to the browser. |
| BETTER_AUTH_SECRET | Better Auth signing/encryption secret | High-entropy secret; never expose to browser. |
| BETTER_AUTH_URL | Canonical app origin used by Better Auth | Environment-specific; validate trusted origins. |
| RAZORPAY_KEY_ID | Public checkout identifier | May be used by browser checkout configuration as intended by provider. |
| RAZORPAY_KEY_SECRET | Server-side payment API/signature secret | Secret; server only. |
| RAZORPAY_WEBHOOK_SECRET | Webhook HMAC secret | Secret; separate from API key secret; raw body verification. |

<!-- Original PDF page: 24 -->
| VARIABLE / SECRET | PURPOSE | HANDLING |
| --- | --- | --- |
| UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN or REDIS_URL | Upstash Redis connection for rate limits/shared cache | Secret; use the connection mode required by the selected library; TLS in production. |
| INNGEST_EVENT_KEY / INNGEST_SIGNING_KEY | Inngest event publishing and webhook/function verification | Secrets; configure separately for preview/staging and production. |
| DELHIVERY_API_TOKEN | Delhivery account-specific B2C API token | Secret; separate staging and production tokens; server only. |
| DELHIVERY_BASE_URL | Environment-specific Delhivery B2C API base URL | Server config; use the exact URL from the Client Developer Portal. |
| DELHIVERY_WEBHOOK_HEADER_NAME / DELHIVERY_WEBHOOK_HEADER_VALUE | Optional configured Scan Push authentication header | Secret; only set to the header Delhivery agrees to send; do not assume HMAC. |
| DELHIVERY_PICKUP_LOCATION_NAME | Registered Delhivery pickup location | Config; must match the account's registered location. |
| RESEND_API_KEY / EMAIL_FROM | Transactional email API key and verified sender | Secret/config; domain verification and sender approval required. |
| TWOFACTOR_API_KEY / SMS_TEMPLATE_* | 2Factor SMS/OTP credentials and approved templates | Secret/config; confirm Indian DLT/sender/template requirements with provider. |
| IMAGE_STORAGE_* | Cloudinary/S3 credentials or signed upload config | Secret; use narrow access policy. |
| NEXT_SERVER_ACTIONS_ENCRYPTION_KEY | Consistent action encryption key for multi-instance self-hosting | Secret; identical across replicas/builds as required. |
| SENTRY_DSN | Error reporting endpoint | Treat as environment config; verify source-map upload credentials remain private. |

<!-- Original PDF page: 24 -->
## Appendix C. Official technical references

The original framework references were consulted on 23 November 2026. Delhivery B2C documentation was rechecked on 2 December 2026. These links are implementation references; confirm account-specific schemas, provider entitlements and version-specific instructions at implementation time.

C1. Better Auth — Next.js integration https://better-auth.com/docs/integrations/next

C2. Better Auth — Prisma adapter and version compatibility https://better-auth.com/docs/adapters/prisma

C3. Prisma — Better Auth with Next.js https://www.prisma.io/docs/guides/authentication/better-auth/nextjs

C4. Prisma — Connection pooling https://www.prisma.io/docs/postgres/database/connection-pooling

C5. Better Auth — Admin plugin / role-based access https://better-auth.com/docs/plugins/admin

C6. Next.js — Data security https://nextjs.org/docs/app/guides/data-security

C7. Next.js — Self-hosting and multi-instance cache coordination https://nextjs.org/docs/app/guides/self-hosting

C8. Next.js — Deploying to platforms https://nextjs.org/docs/app/guides/deploying-to-platforms

C9. Docker — Containerize a Next.js application https://docs.docker.com/guides/nextjs/

C10. PostgreSQL — Preferred index types for text search https://www.postgresql.org/docs/current/textsearch-indexes.html

C11. PostgreSQL — Explicit locking / row-level locks https://www.postgresql.org/docs/current/explicit-locking.html

C12. Razorpay — Standard Checkout best practices https://d6xcmfyh68wv8.cloudfront.net/docs/payments/payment-gateway/web-integration/standard/best-practices/

C13. Razorpay — Payment signature and webhook validation https://github.com/razorpay/markdown-docs/blob/master/webhooks/validate-test.md

C14. Delhivery — B2C Client Developer Portal https://one.delhivery.com/developer-portal/documents/b2c/

C15. Delhivery — B2C API FAQ (tokens, waybills, tracking limits, Scan Push, serviceability and NDR) https://one.delhivery.com/developer-portal/document/b2c/detail/faq

C16. Delhivery — Client Developer Portal guide https://help.delhivery.com/home/docs/client-developer-portal-1

C17. Delhivery — B2C Pickup Requests https://help.delhivery.com/docs/pickup-request

C18. Delhivery — B2C Parcel Orders and shipment lifecycle https://help.delhivery.com/docs/domestic-orders

C19. Delhivery — Pickup Locations https://help.delhivery.com/docs/pickup-locations-1

C20. Inngest — Documentation https://www.inngest.com/docs

C21. Upstash — Redis documentation https://upstash.com/docs/redis/overall/getstarted

C22. Neon — Documentation https://neon.com/docs

C23. Vercel — Next.js deployment documentation https://vercel.com/docs/frameworks/nextjs

C24. Resend — Documentation https://resend.com/docs

C25. 2Factor — API documentation https://2factor.in/v3/api-docs

> **Document Maintenance**

This v1.1 Markdown revision updates the original v1.0 source PDF to select Delhivery B2C as the logistics integration. It also records Vercel + Neon + Upstash + Inngest as the current deployment profile. If account onboarding or implementation changes any of these decisions, update this RFC and its environment/API contracts.

Update this RFC when a decision changes the authentication/session model, deployment topology, database source of truth, payment or inventory state machine, shipping provider contract, or the agreed 10,000-VU test profile. Record the reason and migration impact in the pull request or decision log.
