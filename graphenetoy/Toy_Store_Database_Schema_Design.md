---
title: "Toy Store E-commerce Platform — Database Schema Design"
document_id: "TSE-DB-001"
version: "1.0"
status: "Implementation specification"
source_of_truth: "Toy_Store_Ecommerce_System_Design.md v1.1"
owner: "Two-person development team"
last_updated: "2026-12-03"
stack:
  database: "Neon PostgreSQL"
  orm: "Prisma ORM 7 (pin a Better Auth-compatible version)"
  authentication: "Better Auth"
  application: "Next.js App Router / TypeScript"
  cache: "Upstash Redis"
  background_jobs: "Inngest"
  payments: "Razorpay"
  logistics: "Delhivery B2C"
---

# Toy Store E-commerce Platform — Database Schema Design

> **Purpose:** This document is the database implementation specification for the Toy Store e-commerce application. It defines the logical entities, fields, relationships, constraints, indexes, lifecycle rules and migration sequence. It is intended to be consumed by an AI coding agent and the two-person development team.

> **Architecture:** Next.js App Router modular monolith; Better Auth; Neon PostgreSQL; Prisma; Upstash Redis; Inngest; Razorpay; Delhivery B2C; Cloudinary; Resend; 2Factor. Do not create a separate Express API or separate databases for the initial release.

---

## 0. Instructions for the AI coding agent

1. Read `Toy_Store_Ecommerce_System_Design.md` before implementing this specification. If the two documents appear to conflict, stop and report the conflict rather than silently choosing one.
2. Inspect the repository and installed dependency versions before editing `schema.prisma`.
3. Use Prisma ORM 7 and a Better Auth + Prisma adapter version pair confirmed compatible by the current official documentation. Pin exact versions in the lockfile. Do not assume compatibility with a future Prisma major version.
4. Generate Better Auth's required schema using its supported Prisma integration. Better Auth owns its identity/session/account/verification models. Do not hand-build a second authentication system or duplicate these tables.
5. Extend the Better Auth user model only with application-specific fields explicitly required by the design, such as a server-managed role, using the supported Better Auth schema-extension process.
6. Keep the database in one Neon PostgreSQL database and one Prisma schema for the initial release. Organize application code into domain modules, not separate databases.
7. Build the schema through small, ordered migrations. Do not create one unreviewed mega-migration.
8. Use PostgreSQL constraints and transactions for critical invariants. Application validation alone is insufficient for inventory, unique identifiers and webhook deduplication.
9. Store money as integer paise (`Int`) plus an ISO currency code. Never store monetary values in floating-point fields.
10. Preserve immutable order-item and delivery-address snapshots. Do not rely on current product/address records to reconstruct historic orders.
11. Keep order, payment and shipment statuses as separate state machines.
12. Redis is never the durable source of truth for orders, payments, cart contents or inventory.
13. Do not implement guest checkout, COD, coupons, returns/replacements, multi-warehouse stock or tax rules unless the business owner confirms the policies. Build optional models only when the relevant feature is approved.
14. Do not invent Delhivery request/response fields. Persist provider identifiers and normalized internal status; store raw provider metadata only when it is safe and useful, with sensitive data redacted.
15. After each migration, run Prisma format/validate/generate, migration tests and relevant relation/constraint tests. Report actual command results.

### 0.1 Required implementation outputs

- `prisma/schema.prisma` with Better Auth-generated models plus application models in this specification.
- Ordered migration history under `prisma/migrations/`.
- `prisma/seed.ts` with safe development-only seed data and a controlled admin bootstrap process.
- A Mermaid ER diagram or generated schema diagram kept in the repository.
- Tests for foreign keys, unique constraints, inventory invariants, idempotency and lifecycle transitions.
- Updated `README.md` and `.env.example` with placeholders only; never commit secrets.

---

## 1. Global database conventions

### 1.1 Naming and identifiers

- Use opaque IDs consistently. Prefer UUID or CUID-style identifiers; do not mix formats without a reason.
- Use Prisma model names in PascalCase and fields in camelCase. Let Prisma map to snake_case table/column names if the repository adopts that convention; apply it consistently.
- Use `createdAt DateTime @default(now())` and `updatedAt DateTime @updatedAt` on mutable business entities.
- Use explicit enum types for controlled lifecycle state rather than free-form strings, except where retaining a provider's raw status/code is intentional.
- Use `String` for phone numbers, PIN codes, SKUs, AWBs and external IDs. These are identifiers, not arithmetic values.
- Define database timestamps in UTC. Convert to the store/customer timezone only in the application presentation layer.

### 1.2 Monetary values

All monetary values are integer paise and must be accompanied by a currency code where the value is stored outside a tightly scoped INR-only table.

Examples:
- ₹499.00 = `49900` paise.
- ₹1,299.50 = `129950` paise.

Required rules:
- Never use JavaScript floating-point arithmetic for totals.
- Recalculate cart totals on the server from current product, tax and shipping rules.
- Snapshot unit price, tax and line total into `OrderItem` at order creation.
- Snapshot order subtotal, discount, shipping, tax and total into `Order`.
- Do not silently recalculate historic orders after product price changes.

### 1.3 Delete and retention policy

- Products, categories, brands and variants referenced by orders should be archived/deactivated, not hard-deleted.
- Orders, order items, payments, refunds, shipment events, webhook records, inventory movements and audit logs must not be cascade-deleted during normal admin operations.
- Cart items may cascade-delete when their cart is deleted.
- Customer addresses may be deleted by the owner, but order delivery-address snapshots remain.
- User deletion/anonymization must follow a business-approved privacy and accounting retention policy. Do not cascade-delete financial/order history by default.
- For every relation, select `onDelete` behavior deliberately; do not rely on accidental Prisma defaults.

---

## 2. Domain map

The database is divided into these logical domains:

| Domain | Models | Responsibility |
|---|---|---|
| Identity and customers | Better Auth `User`, `Session`, `Account`, `Verification`; `CustomerProfile`, `Address` | Authentication identity, customer profile and saved delivery addresses |
| Catalog | `Category`, `Brand`, `Product`, `ProductVariant`, `ProductImage` | Product discovery and product/SKU data |
| Inventory | `Inventory`, `InventoryReservation`, `InventoryMovement` | Available stock, checkout reservation and audit history |
| Shopping | `Cart`, `CartItem`, optional `Coupon` | Persistent customer shopping state |
| Orders and payments | `Order`, `OrderItem`, `PaymentAttempt`, `Refund`, `WebhookEvent` | Purchase record, payment attempts and gateway events |
| Shipping | `Shipment`, `ShipmentEvent`, `PickupRequest`, `PickupRequestShipment`, `ShippingWebhookEvent` | Delhivery fulfilment, AWB, pickup and tracking |
| Operations | `Notification`, `OutboxEvent`, `AuditLog` | Communication, reliable background processing and audit trail |

---

## 3. Enumerations

Create Prisma enums for the following controlled values. Names may be adapted to the repository's naming convention, but meaning and terminal-state rules must remain consistent.

```prisma
enum UserRole {
  CUSTOMER
  ADMIN
}

enum ProductStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}

enum CartStatus {
  ACTIVE
  CHECKED_OUT
  ABANDONED
}

enum OrderStatus {
  PENDING_PAYMENT
  CONFIRMED
  PROCESSING
  READY_TO_SHIP
  SHIPPED
  DELIVERED
  CANCELLED
  RETURN_REQUESTED
  RETURNED
}

enum PaymentProvider {
  RAZORPAY
}

enum PaymentStatus {
  PENDING
  AUTHORIZED
  CAPTURED
  FAILED
  PARTIALLY_REFUNDED
  REFUNDED
}

enum RefundStatus {
  PENDING
  PROCESSED
  FAILED
  CANCELLED
}

enum ReservationStatus {
  ACTIVE
  COMMITTED
  RELEASED
}

enum ShipmentProvider {
  DELHIVERY
}

enum ShipmentStatus {
  CREATED
  MANIFESTED
  PICKUP_SCHEDULED
  PICKED_UP
  IN_TRANSIT
  OUT_FOR_DELIVERY
  DELIVERED
  DELIVERY_ATTEMPTED
  EXCEPTION
  NDR
  RTO_INITIATED
  RTO_IN_TRANSIT
  RTO_DELIVERED
  CANCELLED
  UNKNOWN
}

enum PickupRequestStatus {
  REQUESTED
  SCHEDULED
  PICKED_UP
  COMPLETED
  FAILED
  CANCELLED
  UNKNOWN
}

enum WebhookProcessingStatus {
  RECEIVED
  ACCEPTED
  PROCESSING
  PROCESSED
  DUPLICATE
  REJECTED
  FAILED
}

enum NotificationChannel {
  EMAIL
  SMS
}

enum NotificationStatus {
  QUEUED
  SENDING
  SENT
  DELIVERED
  FAILED
  SUPPRESSED
}

enum OutboxStatus {
  PENDING
  DISPATCHED
  PROCESSED
  FAILED
}
```

### Enum notes

- Better Auth may use its own role string or plugin-specific role representation. Map `UserRole` only if compatible with the chosen Better Auth configuration. Never accept a role value from public sign-up input.
- Delhivery has provider-specific scan/NSL statuses. Preserve the raw provider code/status on shipment events and map it into `ShipmentStatus`; do not assume every provider code maps one-to-one.
- Do not transition an order to `DELIVERED` solely because a shipment tracking event was received unless the order service validates that transition.
- COD is not included in the initial `PaymentProvider`/payment-state design. Add a separate payment method and collection state only after COD is approved.

---

## 4. Entity specifications

## 4.1 Identity and customers

### 4.1.1 Better Auth models — generated and owned by Better Auth

Required Better Auth models generally include:
- `User`
- `Session`
- `Account`
- `Verification`

The exact schema and required fields must come from the installed Better Auth version's supported schema generator/integration documentation. Do not copy a guessed schema from this document.

Application-specific user requirements:
- User has a server-managed role (`CUSTOMER` or `ADMIN`) or an equivalent role representation supported by Better Auth.
- Public registration must always create a customer-level account.
- Admin assignment must happen only through a trusted seed/invite/admin operation.
- Keep Better Auth's user/session/account/verification ownership intact.

### 4.1.2 `CustomerProfile`

**Purpose:** Store customer-specific application data not owned by Better Auth.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `userId` | `String` | Yes | Unique FK to Better Auth `User.id`; one profile per user |
| `phone` | `String?` | No | Store as text; normalize/validate in application |
| `preferences` | `Json?` | No | Non-critical display/communication preferences only; do not put authorization state here |
| `createdAt` | `DateTime` | Yes | `now()` |
| `updatedAt` | `DateTime` | Yes | Prisma `@updatedAt` |

**Relations:**
- `User 1 — 0..1 CustomerProfile`.

**Constraints/indexes:**
- `userId` unique.
- FK to Better Auth user.

### 4.1.3 `Address`

**Purpose:** Customer's saved delivery addresses.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `userId` | `String` | Yes | FK to `User` |
| `label` | `String?` | No | e.g. Home / Work |
| `recipientName` | `String` | Yes | Delivery recipient |
| `phone` | `String` | Yes | Delivery contact number |
| `addressLine1` | `String` | Yes | First address line |
| `addressLine2` | `String?` | No | Second address line |
| `landmark` | `String?` | No | Optional landmark |
| `city` | `String` | Yes | City/town |
| `state` | `String` | Yes | State |
| `pincode` | `String` | Yes | Preserve leading zeroes if any |
| `countryCode` | `String` | Yes | Default `IN` |
| `isDefault` | `Boolean` | Yes | Default false |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `User 1 — N Address`.

**Constraints/indexes:**
- Index `(userId, isDefault)`.
- All reads/updates/deletes must include ownership checks.
- If the product requires exactly one default address per user, enforce it in a transaction or a PostgreSQL partial unique index via custom SQL migration. A normal Prisma `@@unique([userId, isDefault])` is not suitable because it would permit at most one non-default address too.

**Historical rule:** Checkout copies the selected address into `Order.deliveryAddressSnapshot`. The order must not depend on the saved address remaining unchanged.

---

## 4.2 Catalog

### 4.2.1 `Category`

**Purpose:** Hierarchical product categories.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `name` | `String` | Yes | Display name |
| `slug` | `String` | Yes | Unique URL slug |
| `description` | `String?` | No | Optional content |
| `parentId` | `String?` | No | Self-relation to parent category |
| `isActive` | `Boolean` | Yes | Default true |
| `sortOrder` | `Int` | Yes | Default 0 |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `Category 1 — N Product`.
- `Category 1 — N Category` through optional `parentId` (self-relation).

**Constraints/indexes:**
- Unique `slug`.
- Index `(parentId, isActive, sortOrder)`.
- Prevent a category from being its own parent or creating cycles in service logic.
- Archive categories rather than deleting categories referenced by products.

### 4.2.2 `Brand`

**Purpose:** Optional normalized toy brand catalogue.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `name` | `String` | Yes | Brand name |
| `slug` | `String` | Yes | Unique slug |
| `logoUrl` | `String?` | No | Cloudinary URL |
| `isActive` | `Boolean` | Yes | Default true |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `Brand 1 — N Product`.

**Constraints/indexes:**
- Unique `slug`.
- Prefer archiving over hard deletion once referenced by products.

### 4.2.3 `Product`

**Purpose:** Product-level content, independent from sellable SKU/variant records.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `name` | `String` | Yes | Product display name |
| `slug` | `String` | Yes | Unique SEO-friendly slug |
| `description` | `String` | Yes | Product description; can be long text |
| `shortDescription` | `String?` | No | Listing summary |
| `categoryId` | `String` | Yes | FK to `Category` |
| `brandId` | `String?` | No | FK to `Brand` |
| `ageMin` | `Int?` | No | Minimum age guidance in years |
| `ageMax` | `Int?` | No | Maximum age guidance in years |
| `highlights` | `Json?` | No | Structured non-critical product highlights |
| `status` | `ProductStatus` | Yes | Default `DRAFT` |
| `publishedAt` | `DateTime?` | No | Set when published |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `Category 1 — N Product`.
- `Brand 1 — N Product` (brand optional on product).
- `Product 1 — N ProductVariant`.
- `Product 1 — N ProductImage`.

**Constraints/indexes:**
- Unique `slug`.
- Index `(status, categoryId)`.
- Index `(status, brandId)`.
- Index `createdAt` where needed for newest sorting.
- Public queries must only return `PUBLISHED` products.
- A product must have at least one sellable variant before publication; enforce in service logic/transaction.
- Avoid hard-deleting products referenced by historical orders.

**Search:** PostgreSQL full-text search over product name, description, brand and category. Add a GIN-indexed `tsvector` through a custom SQL migration if needed; Prisma may represent the field as an unsupported database type or leave it outside the generated model. Keep the SQL migration documented. Do not create an arbitrary JSON search strategy for common filters.

### 4.2.4 `ProductVariant`

**Purpose:** One sellable SKU. A product with no customer-selectable options still has one default variant.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `productId` | `String` | Yes | FK to `Product` |
| `sku` | `String` | Yes | Globally unique SKU |
| `barcode` | `String?` | No | Optional barcode |
| `name` | `String?` | No | Optional variant label |
| `attributes` | `Json?` | No | e.g. colour/model; validate shape with Zod |
| `mrpPaise` | `Int` | Yes | MRP in paise |
| `sellingPricePaise` | `Int` | Yes | Selling price in paise |
| `currency` | `String` | Yes | Default `INR` |
| `taxClass` | `String?` | No | Classification only; approved tax rules live in application/config until formalized |
| `isActive` | `Boolean` | Yes | Default true |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `Product 1 — N ProductVariant`.
- `ProductVariant 1 — 1 Inventory`.
- `ProductVariant 1 — N CartItem`.
- `ProductVariant 1 — N OrderItem`.
- `ProductVariant 1 — N ProductImage` (optional relation from image to variant).
- `ProductVariant 1 — N InventoryReservation`.
- `ProductVariant 1 — N InventoryMovement`.

**Constraints/indexes:**
- Unique `sku`.
- Index `productId`.
- Non-negative `mrpPaise` and `sellingPricePaise`; enforce with database check constraints through SQL migration and application validation.
- Prefer deactivation over deletion after variant has been used in an order.

### 4.2.5 `ProductImage`

**Purpose:** Store image metadata; the actual image bytes live in Cloudinary or an approved object store.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `productId` | `String` | Yes | FK to `Product` |
| `variantId` | `String?` | No | Optional FK to `ProductVariant` |
| `imageUrl` | `String` | Yes | Approved hosted image URL |
| `publicId` | `String?` | No | Cloudinary asset identifier |
| `altText` | `String?` | No | Accessibility text |
| `sortOrder` | `Int` | Yes | Default 0 |
| `width` | `Int?` | No | Pixel width |
| `height` | `Int?` | No | Pixel height |
| `createdAt` | `DateTime` | Yes | Creation time |

**Relations:**
- `Product 1 — N ProductImage`.
- `ProductVariant 1 — N ProductImage` (optional variant association).

**Indexes:** `(productId, sortOrder)` and `(variantId, sortOrder)`.

---

## 4.3 Inventory

### 4.3.1 `Inventory`

**Purpose:** Authoritative stock balance for one SKU in the initial single-logical-location model.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `variantId` | `String` | Yes | Unique FK to `ProductVariant` |
| `onHand` | `Int` | Yes | Physical stock on hand; default 0 |
| `reserved` | `Int` | Yes | Stock held by active reservations; default 0 |
| `version` | `Int` | Yes | Optimistic concurrency/version field; default 0 |
| `updatedAt` | `DateTime` | Yes | Updated on stock mutation |

**Relations:**
- `ProductVariant 1 — 1 Inventory`.

**Non-negotiable invariant:** `0 <= reserved <= onHand`. Available quantity is `onHand - reserved`.

**Constraints/indexes:**
- Unique `variantId`.
- PostgreSQL check constraints for `onHand >= 0`, `reserved >= 0`, and `reserved <= onHand` through a SQL migration.

### 4.3.2 `InventoryReservation`

**Purpose:** Temporary stock hold created as part of checkout/order creation.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `orderId` | `String` | Yes | FK to `Order` |
| `variantId` | `String` | Yes | FK to `ProductVariant` |
| `quantity` | `Int` | Yes | Positive reserved quantity |
| `status` | `ReservationStatus` | Yes | Default `ACTIVE` |
| `expiresAt` | `DateTime` | Yes | Reservation expiry time |
| `committedAt` | `DateTime?` | No | When payment/fulfilment commits stock |
| `releasedAt` | `DateTime?` | No | When reservation is released |
| `createdAt` | `DateTime` | Yes | Creation time |

**Relations:**
- `Order 1 — N InventoryReservation`.
- `ProductVariant 1 — N InventoryReservation`.

**Constraints/indexes:**
- Unique `(orderId, variantId)` for one reservation line per SKU per order.
- Index `(status, expiresAt)` for expiry job scans.
- Index `variantId`.
- `quantity > 0` check constraint.
- A reservation transitions only once from `ACTIVE` to either `COMMITTED` or `RELEASED`; no transition out of a terminal state.

### 4.3.3 `InventoryMovement`

**Purpose:** Immutable stock change history for manual adjustments and order fulfilment.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `variantId` | `String` | Yes | FK to `ProductVariant` |
| `delta` | `Int` | Yes | Signed quantity change to on-hand balance |
| `reason` | `String` | Yes | Controlled reason code or validated text |
| `actorId` | `String?` | No | Better Auth user ID for manual/admin action; null for system action |
| `referenceType` | `String?` | No | e.g. ORDER, ADMIN_ADJUSTMENT, RETURN |
| `referenceId` | `String?` | No | Related entity ID |
| `notes` | `String?` | No | Admin explanation; avoid sensitive information |
| `createdAt` | `DateTime` | Yes | Immutable event time |

**Relations:**
- `ProductVariant 1 — N InventoryMovement`.
- `User 1 — N InventoryMovement` (optional actor relation; set null if user is removed under approved privacy policy).

**Indexes:** `(variantId, createdAt)`, `(referenceType, referenceId)`.

---

## 4.4 Cart and checkout

### 4.4.1 `Cart`

**Purpose:** One persistent active cart per authenticated customer for the initial release.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `userId` | `String` | Yes | Unique FK to `User` for one cart per customer |
| `status` | `CartStatus` | Yes | Default `ACTIVE` |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `User 1 — 0..1 Cart` in the one-cart-per-customer design.
- `Cart 1 — N CartItem`.

**Guest cart decision:** Guest browsing is supported. Guest cart persistence is optional and is not part of the baseline schema. Do not add `guestTokenHash` or guest-cart merge logic unless the owner approves it.

### 4.4.2 `CartItem`

**Purpose:** A selected variant and quantity in a cart.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `cartId` | `String` | Yes | FK to `Cart` |
| `variantId` | `String` | Yes | FK to `ProductVariant` |
| `quantity` | `Int` | Yes | Positive bounded quantity |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `Cart 1 — N CartItem`.
- `ProductVariant 1 — N CartItem`.

**Constraints/indexes:**
- Unique `(cartId, variantId)`.
- Check `quantity > 0` and enforce an owner-approved maximum quantity in service logic.
- Cart price is not authoritative. Refresh product price/status/stock on read and always recalculate at checkout.
- Cart item may be removed if a product is archived; historical order lines must not be affected.

### 4.4.3 `Coupon` — optional, policy-gated

Only implement after coupon/discount rules are approved. If enabled, suggested fields:

- `id String` primary key
- `code String` unique and normalized uppercase
- `discountType` enum (`FIXED`, `PERCENTAGE`)
- `discountValue Int`
- `minimumOrderPaise Int?`
- `maxDiscountPaise Int?`
- `startsAt DateTime?`, `expiresAt DateTime?`
- `usageLimit Int?`, `perUserLimit Int?`
- `isActive Boolean`
- timestamps

If usage tracking is required, add `CouponRedemption` with FK to `Coupon`, `Order` and `User`, plus unique constraints appropriate to the approved redemption policy. Do not rely on a counter alone to enforce per-user limits under concurrency.

---

## 4.5 Orders and payments

### 4.5.1 `Order`

**Purpose:** Durable purchase record. It connects customer, immutable checkout totals, order items, payment attempts, stock reservations and shipments.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `orderNumber` | `String` | Yes | Human-readable unique order reference |
| `userId` | `String` | Yes | FK to `User` |
| `status` | `OrderStatus` | Yes | Default `PENDING_PAYMENT` |
| `subtotalPaise` | `Int` | Yes | Item subtotal before discount/tax/shipping according to approved calculation convention |
| `discountPaise` | `Int` | Yes | Default 0 |
| `shippingPaise` | `Int` | Yes | Default 0 until approved quote/policy |
| `taxPaise` | `Int` | Yes | Default 0 only if tax policy says so; do not infer legal tax treatment |
| `totalPaise` | `Int` | Yes | Final authoritative amount |
| `currency` | `String` | Yes | Default `INR` |
| `deliveryAddressSnapshot` | `Json` | Yes | Immutable selected address snapshot |
| `shippingQuoteSnapshot` | `Json?` | No | Optional provider/policy quote inputs and estimate; redact as needed |
| `couponCodeSnapshot` | `String?` | No | Snapshot only if coupon feature approved |
| `idempotencyKey` | `String?` | No | Client request idempotency key scoped to user |
| `customerNote` | `String?` | No | Optional note if business approves |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `User 1 — N Order`.
- `Order 1 — N OrderItem`.
- `Order 1 — N PaymentAttempt`.
- `Order 1 — N InventoryReservation`.
- `Order 1 — N Shipment`.
- `Order 1 — N Notification`.
- `Order 1 — N OutboxEvent` by aggregate identifier/type (generic relation; not necessarily a direct FK).

**Constraints/indexes:**
- Unique `orderNumber`.
- Unique `(userId, idempotencyKey)` where key is not null; use a PostgreSQL-compatible unique constraint or partial unique index as appropriate.
- Index `(userId, createdAt)` for customer order history.
- Index `(status, createdAt)` for admin queues.
- Check all monetary amounts are non-negative unless an explicitly documented adjustment model permits otherwise.
- Never allow customer updates to set status, totals, payment fields or provider identifiers.

**Snapshot rule:** `deliveryAddressSnapshot` must contain the recipient and full address values at checkout. Store a stable JSON structure and validate it with a versioned Zod schema. Do not use it as a free-form data dumping ground.

### 4.5.2 `OrderItem`

**Purpose:** Immutable record of each purchased SKU at the time the order was placed.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `orderId` | `String` | Yes | FK to `Order` |
| `variantId` | `String` | Yes | FK to `ProductVariant`; retain variants rather than deleting them |
| `productNameSnapshot` | `String` | Yes | Name at purchase time |
| `variantNameSnapshot` | `String?` | No | Variant label at purchase time |
| `skuSnapshot` | `String` | Yes | SKU at purchase time |
| `unitPricePaise` | `Int` | Yes | Price at purchase time |
| `quantity` | `Int` | Yes | Purchased quantity |
| `taxClassSnapshot` | `String?` | No | Tax classification at purchase time |
| `taxPaise` | `Int` | Yes | Item tax snapshot, according to approved tax rules |
| `lineTotalPaise` | `Int` | Yes | Snapshot line total |
| `createdAt` | `DateTime` | Yes | Creation time |

**Relations:**
- `Order 1 — N OrderItem`.
- `ProductVariant 1 — N OrderItem`.

**Constraints:**
- Index `orderId`.
- Enforce positive `quantity` and non-negative monetary fields.
- Do not update item price/SKU/name snapshots when the catalog changes.
- Prefer `onDelete: Restrict` for variant relation. Archive variants rather than deleting historic references.

### 4.5.3 `PaymentAttempt`

**Purpose:** Record one attempt to pay for an order. A customer may retry payment, so an order can have multiple attempts.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `orderId` | `String` | Yes | FK to `Order` |
| `provider` | `PaymentProvider` | Yes | `RAZORPAY` initially |
| `providerOrderId` | `String?` | No | Razorpay order identifier |
| `providerPaymentId` | `String?` | No | Razorpay payment identifier |
| `amountPaise` | `Int` | Yes | Amount sent to provider |
| `currency` | `String` | Yes | Default `INR` |
| `status` | `PaymentStatus` | Yes | Default `PENDING` |
| `failureCode` | `String?` | No | Sanitized provider/application failure code |
| `failureMessage` | `String?` | No | Sanitized, non-sensitive message |
| `capturedAt` | `DateTime?` | No | Capture time |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `Order 1 — N PaymentAttempt`.
- `PaymentAttempt 1 — N Refund`.

**Constraints/indexes:**
- Index `(orderId, createdAt)`.
- Unique `(provider, providerOrderId)` when provider order ID exists.
- Unique `(provider, providerPaymentId)` when provider payment ID exists.
- Do not treat a browser redirect as proof of successful payment. Confirm captured state via verified callback/provider query/webhook.

### 4.5.4 `Refund`

**Purpose:** Auditable refund request/result associated with a payment attempt.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `paymentAttemptId` | `String` | Yes | FK to `PaymentAttempt` |
| `providerRefundId` | `String?` | No | Razorpay refund ID |
| `amountPaise` | `Int` | Yes | Refund amount |
| `reason` | `String?` | No | Business-approved reason |
| `status` | `RefundStatus` | Yes | Default `PENDING` |
| `requestedByUserId` | `String?` | No | Admin actor, FK to User if retained |
| `processedAt` | `DateTime?` | No | Provider completion time |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `PaymentAttempt 1 — N Refund`.
- `User 1 — N Refund` through optional `requestedByUserId`.

**Constraints/indexes:**
- Index `paymentAttemptId`.
- Unique `(providerRefundId)` when present, or `(provider, providerRefundId)` if provider is later stored on Refund.
- Enforce total successful refunds not exceeding captured amount in a transaction/service rule.
- Do not expose refund operations until cancellation/return/refund policy is approved.

### 4.5.5 `WebhookEvent` (payment-provider events)

**Purpose:** Durable record of incoming Razorpay webhook events for signature validation, deduplication and processing.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `provider` | `PaymentProvider` | Yes | Razorpay initially |
| `providerEventId` | `String` | Yes | Stable event identifier from provider |
| `eventType` | `String` | Yes | Provider event type |
| `signatureValid` | `Boolean` | Yes | Validation result |
| `processingStatus` | `WebhookProcessingStatus` | Yes | Default `RECEIVED` |
| `payloadReference` | `String?` | No | Secure reference if raw payload retention is required; avoid storing full sensitive payload by default |
| `receivedAt` | `DateTime` | Yes | Receipt time |
| `processedAt` | `DateTime?` | No | Processing completion time |
| `lastErrorCode` | `String?` | No | Sanitized failure code |

**Constraints/indexes:**
- Unique `(provider, providerEventId)`.
- Index `(processingStatus, receivedAt)`.
- Verify Razorpay HMAC using the exact raw body and configured webhook secret before marking the event trusted.
- Duplicate and out-of-order events must be harmless.

---

## 4.6 Delhivery shipping and tracking

### 4.6.1 `Shipment`

**Purpose:** Provider-neutral internal shipment record with Delhivery-specific identifiers stored as metadata/fields.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `orderId` | `String` | Yes | FK to `Order` |
| `provider` | `ShipmentProvider` | Yes | `DELHIVERY` initially |
| `providerShipmentId` | `String?` | No | Delhivery/provider shipment identifier if provided |
| `providerReference` | `String` | Yes | Internal order reference sent to provider; follow provider's documented length/character rules |
| `awbNumber` | `String?` | No | Delhivery waybill/AWB, assigned during approved shipment flow |
| `pickupLocationName` | `String` | Yes | Registered Delhivery pickup location |
| `status` | `ShipmentStatus` | Yes | Default `CREATED` |
| `courierName` | `String?` | No | Provider-reported courier/service name if available |
| `labelUrl` | `String?` | No | Secure label reference/URL; avoid exposing private provider URLs directly without authorization |
| `labelStorageKey` | `String?` | No | Optional copied file reference in approved storage |
| `manifestedAt` | `DateTime?` | No | Manifest response time |
| `pickedUpAt` | `DateTime?` | No | Pickup time |
| `deliveredAt` | `DateTime?` | No | Delivery time |
| `lastTrackedAt` | `DateTime?` | No | Last successful Tracking API/Scan Push update |
| `lastProviderStatus` | `String?` | No | Raw provider status summary |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `Order 1 — N Shipment` (one order may have multiple parcels/shipments if required).
- `Shipment 1 — N ShipmentEvent`.
- `Shipment N — M PickupRequest` through `PickupRequestShipment` (manual pickup only; optional relationship).
- `Shipment 1 — N ShippingWebhookEvent` (optional link from accepted event record).

**Constraints/indexes:**
- Unique `(provider, awbNumber)` when AWB is present.
- Index `(orderId, createdAt)`.
- Index `(provider, status, lastTrackedAt)` for reconciliation scans.
- Index `providerReference`.
- Do not create a second shipment on retry after an ambiguous provider timeout. Reconcile by provider reference/order reference first, using the exact Delhivery B2C contract available to the retailer.

### 4.6.2 `ShipmentEvent`

**Purpose:** Append-only tracking timeline. Preserve both provider-specific details and customer-facing normalized status.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `shipmentId` | `String` | Yes | FK to `Shipment` |
| `providerEventId` | `String?` | No | Provider event identifier if supplied |
| `dedupeKey` | `String` | Yes | Deterministic unique key if provider lacks a stable event ID |
| `nslCode` | `String?` | No | Delhivery NSL code, preserve as raw provider metadata |
| `scanType` | `String?` | No | Raw provider scan type |
| `rawStatus` | `String?` | No | Raw provider status text/code |
| `normalizedStatus` | `ShipmentStatus` | Yes | Internal customer/admin status |
| `location` | `String?` | No | Scan location text if supplied |
| `instructions` | `String?` | No | Provider remark/instruction, sanitize before display |
| `eventTime` | `DateTime` | Yes | Provider scan timestamp normalized to UTC |
| `receivedAt` | `DateTime` | Yes | Time received by application |
| `createdAt` | `DateTime` | Yes | Record creation time |

**Relations:**
- `Shipment 1 — N ShipmentEvent`.

**Constraints/indexes:**
- Unique `dedupeKey` per provider event strategy (or unique `(shipmentId, dedupeKey)`).
- Index `(shipmentId, eventTime)`.
- Treat this as append-only. Correct mistakes by recording a new event or audited correction, not silently rewriting scan history.
- Do not display raw NSL codes as the primary customer-facing status.

### 4.6.3 `PickupRequest`

**Purpose:** Track a Delhivery pickup request when the merchant account uses manual pickup rather than configured auto-pickup.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `providerPickupId` | `String?` | No | Delhivery PUR ID if returned |
| `pickupLocationName` | `String` | Yes | Must match registered pickup location |
| `scheduledDate` | `DateTime` | Yes | Requested date/slot; exact semantics from account API contract |
| `status` | `PickupRequestStatus` | Yes | Default `REQUESTED` |
| `providerResponseReference` | `String?` | No | Redacted safe reference/response identifier |
| `createdByUserId` | `String?` | No | Admin actor |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `PickupRequest 1 — N PickupRequestShipment`.
- `Shipment 1 — N PickupRequestShipment`.
- `User 1 — N PickupRequest` through optional creator.

**Constraints/indexes:**
- Unique provider pickup ID when present.
- Index `(pickupLocationName, scheduledDate, status)`.
- Do not create pickup requests when Delhivery account auto-pickup rules make them unnecessary.

### 4.6.4 `PickupRequestShipment` (join model)

**Purpose:** Associate multiple ready-to-ship shipments with a single pickup request while keeping pickup history explicit.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `pickupRequestId` | `String` | Yes | FK to `PickupRequest` |
| `shipmentId` | `String` | Yes | FK to `Shipment` |
| `createdAt` | `DateTime` | Yes | Association time |

**Relations:**
- `PickupRequest N — M Shipment` through this join model.

**Constraints:**
- Composite primary key or unique `(pickupRequestId, shipmentId)`.
- Index `shipmentId`.
- Confirm whether a shipment can appear in multiple pickup requests under the retailer's workflow; service logic must prevent duplicate active pickup scheduling.

### 4.6.5 `ShippingWebhookEvent`

**Purpose:** Persist accepted Delhivery Scan Push callbacks so the webhook endpoint can respond quickly and Inngest can process them asynchronously.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `dedupeKey` | `String` | Yes | Stable provider event ID or deterministic key from documented scan fields |
| `shipmentId` | `String?` | No | FK to `Shipment`, may be unresolved at initial receipt |
| `authValid` | `Boolean` | Yes | Whether configured header/token validation passed |
| `processingStatus` | `WebhookProcessingStatus` | Yes | Default `RECEIVED` |
| `providerAwb` | `String?` | No | AWB parsed from callback |
| `providerReference` | `String?` | No | Reference/order identifier parsed from callback |
| `payloadReference` | `String?` | No | Secure pointer to redacted payload if retention is required |
| `receivedAt` | `DateTime` | Yes | Receipt timestamp |
| `processedAt` | `DateTime?` | No | Completion timestamp |
| `lastErrorCode` | `String?` | No | Sanitized processing error |

**Relations:**
- `Shipment 1 — N ShippingWebhookEvent` (optional until shipment is resolved).

**Constraints/indexes:**
- Unique `dedupeKey`.
- Index `(processingStatus, receivedAt)`.
- Delhivery Scan Push authentication is account-configured. Do not assume the callback uses HMAC; confirm the exact configured header/token and payload contract in the retailer's authenticated Delhivery B2C portal.
- Return a successful response only after the event has been durably accepted. Process the tracking update asynchronously.
- Use scheduled Tracking API reconciliation to recover missed Scan Push events.

---

## 4.7 Notifications and operations

### 4.7.1 `Notification`

**Purpose:** Track transactional email/SMS attempts and delivery state. Actual sending is handled asynchronously by Inngest through provider adapters.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `userId` | `String?` | No | FK to `User`; nullable for system/admin notifications |
| `orderId` | `String?` | No | Optional FK to `Order` |
| `channel` | `NotificationChannel` | Yes | `EMAIL` or `SMS` |
| `templateKey` | `String` | Yes | Internal template identifier |
| `recipientMasked` | `String?` | No | Masked address/phone for admin UI; do not store more than needed |
| `provider` | `String` | Yes | `RESEND` or `2FACTOR` initially |
| `providerMessageId` | `String?` | No | Provider message ID |
| `status` | `NotificationStatus` | Yes | Default `QUEUED` |
| `attemptCount` | `Int` | Yes | Default 0 |
| `lastErrorCode` | `String?` | No | Sanitized error code |
| `sentAt` | `DateTime?` | No | Sent timestamp |
| `deliveredAt` | `DateTime?` | No | Delivery timestamp where provider supports it |
| `createdAt` | `DateTime` | Yes | Creation time |
| `updatedAt` | `DateTime` | Yes | Update time |

**Relations:**
- `User 1 — N Notification` (optional user link).
- `Order 1 — N Notification` (optional order link).

**Indexes:** `(status, createdAt)`, `(userId, createdAt)`, `(orderId, createdAt)`, `providerMessageId` when useful.

**Privacy:** Do not store auth tokens, OTP values, payment credentials, full addresses or unnecessary message payloads. OTP delivery and OTP verification should use Better Auth/provider-supported flows; do not persist OTP secrets in this table.

### 4.7.2 `OutboxEvent`

**Purpose:** Reliable handoff from a committed database transaction to Inngest functions.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `aggregateType` | `String` | Yes | e.g. ORDER, PAYMENT, SHIPMENT |
| `aggregateId` | `String` | Yes | Related business entity ID; generic reference, not necessarily an FK |
| `eventType` | `String` | Yes | Typed domain event name |
| `payload` | `Json` | Yes | Minimal event data; no secrets or unnecessary personal data |
| `idempotencyKey` | `String` | Yes | Unique key for event dispatch/deduplication |
| `status` | `OutboxStatus` | Yes | Default `PENDING` |
| `attemptCount` | `Int` | Yes | Default 0 |
| `availableAt` | `DateTime` | Yes | Default now; supports delayed retry |
| `processedAt` | `DateTime?` | No | Successful processing time |
| `lastErrorCode` | `String?` | No | Sanitized failure code |
| `createdAt` | `DateTime` | Yes | Creation time |

**Relations:**
- Generic aggregate relationship to `Order`, `PaymentAttempt` or `Shipment` via `aggregateType` + `aggregateId`; do not create polymorphic foreign keys unless the schema chooses a different explicit design.

**Constraints/indexes:**
- Unique `idempotencyKey`.
- Index `(status, availableAt)` for dispatcher scans.
- Insert the outbox record in the same PostgreSQL transaction as the business state change it represents.
- Inngest functions must be idempotent because dispatch and event execution may be retried.

### 4.7.3 `AuditLog`

**Purpose:** Immutable audit trail for sensitive admin and system operations.

| Field | Suggested type | Required | Notes |
|---|---|---:|---|
| `id` | `String` | Yes | Primary key |
| `actorId` | `String?` | No | FK to `User`; null for system action |
| `action` | `String` | Yes | Controlled action name, e.g. PRODUCT_PRICE_UPDATED |
| `targetType` | `String` | Yes | e.g. PRODUCT, INVENTORY, ORDER, REFUND |
| `targetId` | `String` | Yes | Target entity ID |
| `reason` | `String?` | No | Required for sensitive stock/refund adjustments where policy says so |
| `metadata` | `Json?` | No | Minimal before/after metadata; redact secrets/PII |
| `requestId` | `String?` | No | Request correlation ID |
| `createdAt` | `DateTime` | Yes | Immutable event time |

**Relations:**
- `User 1 — N AuditLog` through optional actor relation.

**Indexes:** `(targetType, targetId, createdAt)`, `(actorId, createdAt)`, `(action, createdAt)`.

---

## 5. Relationship summary

| Parent | Cardinality | Child | Notes |
|---|---|---|---|
| User | 1 to 0..1 | CustomerProfile | One optional customer profile |
| User | 1 to many | Address | Saved addresses |
| User | 1 to 0..1 | Cart | One persistent cart in initial authenticated-cart design |
| User | 1 to many | Order | Customer purchase history |
| User | 1 to many | Notification | Optional user-targeted notifications |
| Category | 1 to many | Product | Product category |
| Category | 1 to many | Category | Parent/child category tree |
| Brand | 1 to many | Product | Optional brand relation |
| Product | 1 to many | ProductVariant | Product has one or more SKUs |
| Product | 1 to many | ProductImage | Product gallery |
| ProductVariant | 1 to 1 | Inventory | One stock balance per sellable SKU |
| ProductVariant | 1 to many | ProductImage | Optional variant-specific images |
| ProductVariant | 1 to many | CartItem | Variant in customer carts |
| ProductVariant | 1 to many | OrderItem | Historical purchase line |
| ProductVariant | 1 to many | InventoryReservation | Reservation lines |
| ProductVariant | 1 to many | InventoryMovement | Stock movement audit |
| Cart | 1 to many | CartItem | Cart line items |
| Order | 1 to many | OrderItem | Immutable purchase lines |
| Order | 1 to many | PaymentAttempt | Retryable payment attempts |
| PaymentAttempt | 1 to many | Refund | One payment attempt may have multiple refund records |
| Order | 1 to many | InventoryReservation | Stock held for the order |
| Order | 1 to many | Shipment | One order may be split into parcels |
| Shipment | 1 to many | ShipmentEvent | Tracking history |
| PickupRequest | many to many | Shipment | Through `PickupRequestShipment` |
| Shipment | 1 to many | ShippingWebhookEvent | Accepted callback records, optional shipment resolution |
| Order | 1 to many | Notification | Order-related notifications |
| User | 1 to many | AuditLog | Admin actor history |

---

## 6. Mermaid ER diagrams

The diagrams below express the intended logical relationships. Better Auth's generated models are represented as `USER` and related auth records; exact generated model fields must be taken from Better Auth tooling.

### 6.1 Identity, catalog, inventory and cart

```mermaid
erDiagram
    USER ||--o| CUSTOMER_PROFILE : has
    USER ||--o{ ADDRESS : saves
    USER ||--o| CART : owns

    CATEGORY o|--o{ CATEGORY : parent_of
    CATEGORY ||--o{ PRODUCT : categorizes
    BRAND o|--o{ PRODUCT : brands
    PRODUCT ||--|{ PRODUCT_VARIANT : has
    PRODUCT ||--o{ PRODUCT_IMAGE : displays
    PRODUCT_VARIANT o|--o{ PRODUCT_IMAGE : variant_images

    PRODUCT_VARIANT ||--|| INVENTORY : has_balance
    PRODUCT_VARIANT ||--o{ INVENTORY_RESERVATION : reserved_for
    PRODUCT_VARIANT ||--o{ INVENTORY_MOVEMENT : records

    CART ||--o{ CART_ITEM : contains
    PRODUCT_VARIANT ||--o{ CART_ITEM : selected_as
```

### 6.2 Orders, payments, shipping and operations

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT_VARIANT ||--o{ ORDER_ITEM : snapshot_of

    ORDER ||--o{ INVENTORY_RESERVATION : reserves
    ORDER ||--o{ PAYMENT_ATTEMPT : paid_by
    PAYMENT_ATTEMPT ||--o{ REFUND : refunded_by
    PAYMENT_ATTEMPT ||--o{ WEBHOOK_EVENT : updated_by

    ORDER ||--o{ SHIPMENT : fulfilled_by
    SHIPMENT ||--o{ SHIPMENT_EVENT : has_timeline
    SHIPMENT ||--o{ SHIPPING_WEBHOOK_EVENT : receives
    PICKUP_REQUEST ||--o{ PICKUP_REQUEST_SHIPMENT : groups
    SHIPMENT ||--o{ PICKUP_REQUEST_SHIPMENT : included_in

    USER o|--o{ NOTIFICATION : receives
    ORDER o|--o{ NOTIFICATION : triggers
    USER o|--o{ AUDIT_LOG : acts
```

---

## 7. Critical constraints and invariants

These must be enforced in PostgreSQL where possible and in domain services/transactions as well.

### 7.1 Inventory invariants

- `onHand >= 0`.
- `reserved >= 0`.
- `reserved <= onHand`.
- `available = onHand - reserved`.
- A reservation can transition only once from `ACTIVE` to `COMMITTED` or `RELEASED`.
- Checkout reservation, order creation and order-item snapshots happen in one short PostgreSQL transaction.
- Never call Razorpay, Delhivery, Cloudinary, Resend or 2Factor while holding a database transaction open.
- Redis is not used to decide whether a unit can be sold.

Illustrative conditional stock update:

```sql
UPDATE "Inventory"
SET "reserved" = "reserved" + $1,
    "version" = "version" + 1,
    "updatedAt" = NOW()
WHERE "variantId" = $2
  AND ("onHand" - "reserved") >= $1
RETURNING "variantId";
```

If no row is returned, the requested quantity is unavailable. Test simultaneous requests for the last unit and assert that exactly one reservation succeeds.

### 7.2 Checkout idempotency

- Checkout accepts cart/variant IDs and quantities, an address reference and approved coupon reference where applicable. It does not accept a client-calculated total.
- Require an idempotency key for order creation.
- Persist `(userId, idempotencyKey)` with the created order/result.
- Repeated identical submissions return the same in-progress order/payment attempt rather than creating duplicate orders.

### 7.3 Payment invariants

- An order may have multiple payment attempts, but the total captured amount must not exceed the amount due under the approved payment rules.
- A payment becomes `CAPTURED` only after server-side provider verification.
- Verify Razorpay checkout signature using the server-held secret and verify webhook HMAC using the exact raw request body and webhook secret.
- Store payment webhook event IDs with a unique constraint.
- Duplicate and out-of-order webhook delivery must not regress a captured payment or duplicate fulfilment.
- Refund totals must not exceed the eligible captured amount.
- Never store card numbers or CVV.

### 7.4 Shipment invariants

- Shipment creation is allowed only for an order that has satisfied the approved fulfilment/payment conditions.
- Persist internal shipment request/reference before or with provider orchestration so ambiguous timeouts can be reconciled.
- Before retrying Delhivery manifestation after a timeout, reconcile by internal provider reference where the B2C API contract supports it. Do not blindly create a second shipment.
- AWB is unique per provider when present.
- Shipment events are deduplicated by provider event ID or documented deterministic key.
- Raw Delhivery scan/NSL values are preserved separately from normalized status.
- A missed Scan Push event is recoverable through scheduled Tracking API reconciliation.
- Pickup requests are only created if the account uses manual pickup; honor auto-pickup configuration.

### 7.5 Referential integrity and history

- Do not cascade-delete order/payment/refund/shipment/audit records.
- Product/variant rows referenced by an order are archived rather than deleted.
- Order-item and delivery-address snapshots are immutable.
- Inventory movements and shipment events are append-only records.

---

## 8. Index and constraint checklist

| Model | Index / Constraint | Purpose |
|---|---|---|
| Better Auth User | Unique normalized email per Better Auth schema | Prevent duplicate identity |
| CustomerProfile | Unique `userId` | One profile per user |
| Address | `(userId, isDefault)` | Retrieve default/customer addresses |
| Category | Unique `slug`; `(parentId, isActive, sortOrder)` | Category routes/tree |
| Brand | Unique `slug` | Brand routes/filter |
| Product | Unique `slug`; `(status, categoryId)`; `(status, brandId)` | Public catalog queries |
| ProductVariant | Unique `sku`; `productId` | SKU lookup and product joins |
| ProductImage | `(productId, sortOrder)` | Product gallery ordering |
| Inventory | Unique `variantId`; check constraints | One balance per SKU and valid stock |
| InventoryReservation | Unique `(orderId, variantId)`; `(status, expiresAt)` | Prevent duplicate reservation lines and find expiries |
| InventoryMovement | `(variantId, createdAt)`; `(referenceType, referenceId)` | Stock history lookup |
| Cart | Unique `userId` | One authenticated cart per customer |
| CartItem | Unique `(cartId, variantId)` | One line per SKU in cart |
| Order | Unique `orderNumber`; unique `(userId, idempotencyKey)` when key non-null; `(userId, createdAt)`; `(status, createdAt)` | Idempotency, history and admin queue |
| OrderItem | `orderId`; `variantId` | Order details and SKU history |
| PaymentAttempt | `(orderId, createdAt)`; unique provider order/payment IDs when present | Payment attempt lookup/deduplication |
| Refund | `paymentAttemptId`; unique provider refund ID when present | Refund tracking |
| WebhookEvent | Unique `(provider, providerEventId)`; `(processingStatus, receivedAt)` | Payment webhook idempotency and operations |
| Shipment | Unique `(provider, awbNumber)` when present; `(orderId, createdAt)`; `(provider, status, lastTrackedAt)` | Tracking and reconciliation |
| ShipmentEvent | Unique dedupe key; `(shipmentId, eventTime)` | Event deduplication and timeline |
| PickupRequest | Unique provider pickup ID when present; `(pickupLocationName, scheduledDate, status)` | Pickup operations |
| PickupRequestShipment | Unique `(pickupRequestId, shipmentId)`; index `shipmentId` | Pickup grouping |
| ShippingWebhookEvent | Unique `dedupeKey`; `(processingStatus, receivedAt)` | Scan Push deduplication and retries |
| Notification | `(status, createdAt)`; `(userId, createdAt)`; `(orderId, createdAt)` | Notification history/ops |
| OutboxEvent | Unique `idempotencyKey`; `(status, availableAt)` | Reliable dispatch |
| AuditLog | `(targetType, targetId, createdAt)`; `(actorId, createdAt)` | Admin audit review |
| Product search | GIN on weighted `tsvector`; B-tree on frequent filters | Text search and filtered catalog |

Validate indexes against real query plans using representative seeded data and `EXPLAIN (ANALYZE, BUFFERS)`. Avoid adding every conceivable index; indexes increase write/storage costs.

---

## 9. Status lifecycle rules

### 9.1 Order lifecycle (illustrative)

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT
    PENDING_PAYMENT --> CONFIRMED: payment captured / approved COD only if later enabled
    PENDING_PAYMENT --> CANCELLED: payment failed or reservation expired per policy
    CONFIRMED --> PROCESSING
    PROCESSING --> READY_TO_SHIP
    READY_TO_SHIP --> SHIPPED: shipment handed to carrier / provider state confirms
    SHIPPED --> DELIVERED: delivery confirmed
    CONFIRMED --> CANCELLED: only if cancellation policy allows
    PROCESSING --> CANCELLED: only if cancellation policy allows
    DELIVERED --> RETURN_REQUESTED: if return policy allows
    RETURN_REQUESTED --> RETURNED: approved and received
    CANCELLED --> [*]
    DELIVERED --> [*]
    RETURNED --> [*]
```

Do not implement every transition until the store owner confirms cancellation/return policy. The service layer must enforce allowed transitions; never allow arbitrary admin status mutation.

### 9.2 Payment lifecycle

- `PENDING` → `AUTHORIZED` → `CAPTURED` where the gateway flow supports authorization/capture.
- `PENDING` → `FAILED`.
- `CAPTURED` → `PARTIALLY_REFUNDED` → `REFUNDED`.
- Terminal or reversed states must follow verified provider events and reconciliation; never regress `CAPTURED` to `FAILED` due to an older event.

### 9.3 Shipment lifecycle

- Internal shipment state begins at `CREATED`.
- Advance to `MANIFESTED`, pickup and transit states only when supported by the Delhivery response/scan evidence.
- Normalize Delhivery scan/NSL codes through a tested mapping table/service.
- Preserve raw provider status and timestamp for audit/debugging.
- NDR/RTO/exception states must remain visible to admins even when the customer-facing label is simplified.

---

## 10. Migration sequence

Use incremental migrations in dependency order. The exact number of migrations may change if Better Auth schema generation or Prisma relations require it, but avoid creating dependent tables before their parents.

| Migration | Models / changes | Dependencies |
|---|---|---|
| `001_auth` | Better Auth-generated `User`, `Session`, `Account`, `Verification` and app role extension | Better Auth version pinned |
| `002_customer` | `CustomerProfile`, `Address` | Auth `User` |
| `003_catalog_taxonomy` | `Category`, `Brand` | None |
| `004_catalog_products` | `Product`, `ProductVariant`, `ProductImage` | Category, Brand |
| `005_inventory` | `Inventory`, `InventoryMovement` | ProductVariant, User optional actor |
| `006_cart` | `Cart`, `CartItem` | User, ProductVariant |
| `007_orders` | `Order`, `OrderItem` | User, ProductVariant |
| `008_reservations` | `InventoryReservation`; add required constraints and stock checks | Order, ProductVariant, Inventory |
| `009_payments` | `PaymentAttempt`, `Refund`, `WebhookEvent` | Order, User optional refund actor |
| `010_shipping` | `Shipment`, `ShipmentEvent`, `PickupRequest`, `PickupRequestShipment`, `ShippingWebhookEvent` | Order, User optional creator |
| `011_operations` | `Notification`, `OutboxEvent`, `AuditLog` | User, Order and generic aggregate IDs |
| `012_search_and_constraints` | GIN search indexes, check constraints, partial unique indexes, query indexes | Catalog and all applicable tables |

For migrations that need PostgreSQL-specific partial indexes or generated `tsvector` columns, use a reviewed SQL migration. Prisma schema alone may not express every required database feature.

---

## 11. Seed data and admin bootstrap

Development seed data should include:

- A small set of toy categories (e.g. Educational Toys, Remote Control Toys, Board Games, Soft Toys, Outdoor Toys).
- A few fake brands.
- A small product set with variants/SKUs and product-image placeholders.
- Inventory balances for each sellable variant.
- No real customer data, real tokens, payment details or production secrets.

Admin bootstrap:
- Do not allow public registration to choose `ADMIN`.
- Create the first admin through a controlled one-time script or authenticated invitation process.
- Read bootstrap credentials from secure environment variables or create an invite for the intended email; do not hard-code credentials in `seed.ts`.
- Log the bootstrap action in an audit record where practical.

---

## 12. Explicitly deferred / decision-gated schema extensions

Do not build these into the MVP without approval:

| Feature | Additional schema likely needed | Decision required |
|---|---|---|
| Guest cart | `guestTokenHash` on Cart, guest-cart expiry and secure cart merge logic | Is guest cart required? |
| Guest checkout | Nullable `Order.userId`, guest contact/lookup security and order claim process | Is account-free checkout permitted? |
| COD | Payment method/collection state, COD reservation/cancellation rules and delivery collection reconciliation | Is COD offered? |
| Coupons/promotions | `Coupon`, `CouponRedemption`, limits and concurrency rules | What promotions are supported? |
| Returns/replacements | `ReturnRequest`, `ReturnItem`, inspection/refund/replacement lifecycle | What is the return policy? |
| Multi-warehouse | `Warehouse`, per-warehouse `Inventory`, stock transfer and allocation models | Is there more than one stock location? |
| Tax/invoicing engine | Approved tax rules, HSN/tax snapshots, invoice sequence/records | Accountant-approved GST/invoice rules? |
| Reviews/ratings | `ProductReview`, moderation state | Are customer reviews in scope? |
| Wishlist | `Wishlist`, `WishlistItem` | Is wishlist required for launch? |
| Multiple staff roles | Permission/role tables or Better Auth role/permission plugin configuration | Are ADMIN-only permissions sufficient? |

---

## 13. Prisma implementation checklist

### Before writing schema

- [ ] Inspect existing repository and Prisma configuration.
- [ ] Confirm exact Prisma 7, Better Auth and adapter compatibility.
- [ ] Confirm database naming/mapping convention.
- [ ] Confirm whether the Better Auth user role is a string or enum in the selected integration.
- [ ] Review all open business decisions that affect schema optionality.

### Schema implementation

- [ ] Generate Better Auth-owned models.
- [ ] Add enums and customer models.
- [ ] Add catalog, product variants and images.
- [ ] Add inventory, reservations and movements.
- [ ] Add authenticated carts.
- [ ] Add orders and immutable snapshots.
- [ ] Add payment attempts, refunds and payment webhooks.
- [ ] Add Delhivery shipments, scan events, pickup grouping and shipping webhook records.
- [ ] Add notifications, outbox and audit logs.
- [ ] Add indexes, unique constraints, check constraints and custom SQL indexes.

### Validation and testing

- [ ] Run `npx prisma format`.
- [ ] Run `npx prisma validate`.
- [ ] Run `npx prisma generate`.
- [ ] Apply migrations to a fresh development database.
- [ ] Apply migrations to a separate Neon preview/staging branch.
- [ ] Test required relations and delete behavior.
- [ ] Test unique SKU, slug, order number, idempotency and webhook keys.
- [ ] Test inventory check constraints and last-unit concurrent reservation.
- [ ] Test that order snapshots do not change when the product/address changes.
- [ ] Test customer isolation for profile, address, cart and order relations.
- [ ] Confirm Prisma runtime uses Neon pooled connection and migrations use the direct/unpooled connection where required by the selected setup.
- [ ] Document any feature that remains blocked by an unresolved business decision.

---

## 14. AI agent task prompt

Use the following prompt when delegating the database implementation:

```text
Implement the Toy Store database schema according to DATABASE_SCHEMA_DESIGN.md and the parent Toy_Store_Ecommerce_System_Design.md RFC.

Rules:
1. Inspect the current repository and versions first.
2. Do not change the approved architecture or add a separate Express API.
3. Generate Better Auth models through the supported integration; do not duplicate authentication tables.
4. Use Neon PostgreSQL and Prisma ORM 7 with a verified compatible Better Auth adapter version.
5. Implement the entities and relations in this document, using the migration order in Section 10.
6. Enforce unique constraints, foreign keys, check constraints and indexes.
7. Use integer paise for all money.
8. Preserve order-item and delivery-address snapshots.
9. Keep OrderStatus, PaymentStatus and ShipmentStatus independent.
10. Enforce stock reservation atomically in PostgreSQL. Never use Redis as inventory truth.
11. Implement Delhivery B2C shipment/AWB/Scan Push persistence only from the account-approved API contract. Never invent provider fields or authentication rules.
12. Do not implement guest checkout, COD, tax policy, coupon, refund/return policy or multi-warehouse support unless confirmed by the owner.
13. Create migrations incrementally and test against a fresh database.
14. Run Prisma format, validate, generate, migrations, tests and build. Report exact commands and results.
15. Update the implementation docs and list unresolved decisions. Do not claim completion for tests that were not run.

Before making schema changes, return a short implementation plan and identify any conflicts or unanswered decisions. Then implement the smallest safe migration sequence.
```

---

## 15. Official implementation references

Use current documentation at implementation time; version-specific database adapters and external provider payloads can change.

- Better Auth — Next.js integration: https://better-auth.com/docs/integrations/next
- Better Auth — Prisma adapter: https://better-auth.com/docs/adapters/prisma
- Prisma — Better Auth with Next.js: https://www.prisma.io/docs/guides/authentication/better-auth/nextjs
- Prisma — Connection pooling: https://www.prisma.io/docs/postgres/database/connection-pooling
- Neon documentation: https://neon.com/docs
- PostgreSQL text search indexes: https://www.postgresql.org/docs/current/textsearch-indexes.html
- PostgreSQL explicit locking: https://www.postgresql.org/docs/current/explicit-locking.html
- Razorpay payment best practices: https://d6xcmfyh68wv8.cloudfront.net/docs/payments/payment-gateway/web-integration/standard/best-practices/
- Razorpay webhook validation: https://github.com/razorpay/markdown-docs/blob/master/webhooks/validate-test.md
- Delhivery B2C Client Developer Portal: https://one.delhivery.com/developer-portal/documents/b2c/
- Delhivery B2C API FAQ: https://one.delhivery.com/developer-portal/document/b2c/detail/faq
- Inngest documentation: https://www.inngest.com/docs
- Upstash Redis documentation: https://upstash.com/docs/redis/overall/getstarted

---

## 16. Maintenance rule

Update this document when a decision changes the authentication model, an entity or relationship, inventory/payment/shipment lifecycle, provider integration, retention policy or deployment assumptions. Record the reason and migration impact in the pull request or `docs/DECISIONS.md`. The schema in the repository and this specification must not silently drift apart.
