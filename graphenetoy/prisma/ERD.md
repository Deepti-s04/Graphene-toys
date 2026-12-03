# GrapheneToy Database ER Diagram

Generated from [schema.prisma](./schema.prisma) (`TSE-DB-001` / RFC `TSE-SD-001`).

## 1. Identity, Catalog, Inventory & Cart

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ Account : links
    User ||--o| CustomerProfile : has
    User ||--o{ Address : saves
    User ||--o| Cart : owns

    Category o|--o{ Category : parent_of
    Category ||--o{ Product : categorizes
    Brand o|--o{ Product : brands
    Product ||--|{ ProductVariant : has
    Product ||--o{ ProductImage : displays
    ProductVariant o|--o{ ProductImage : variant_images

    ProductVariant ||--|| Inventory : has_balance
    ProductVariant ||--o{ InventoryReservation : reserved_for
    ProductVariant ||--o{ InventoryMovement : records
    User o|--o{ InventoryMovement : actor

    Cart ||--o{ CartItem : contains
    ProductVariant ||--o{ CartItem : selected_as
```

## 2. Orders, Payments, Shipping & Operations

```mermaid
erDiagram
    User ||--o{ Order : places
    Order ||--|{ OrderItem : contains
    ProductVariant ||--o{ OrderItem : snapshot_of

    Order ||--o{ InventoryReservation : reserves
    Order ||--o{ PaymentAttempt : paid_by
    PaymentAttempt ||--o{ Refund : refunded_by
    User o|--o{ Refund : requested_by

    Order ||--o{ Shipment : fulfilled_by
    Shipment ||--o{ ShipmentEvent : has_timeline
    Shipment o|--o{ ShippingWebhookEvent : receives
    PickupRequest ||--o{ PickupRequestShipment : groups
    Shipment ||--o{ PickupRequestShipment : included_in
    User o|--o{ PickupRequest : created_by

    User o|--o{ Notification : receives
    Order o|--o{ Notification : triggers
    User o|--o{ AuditLog : acts
```

## 3. Standalone Operational Tables

- `Verification` — Better Auth verification tokens (`@@map("verification")`).
- `WebhookEvent` — Razorpay payment webhook deduplication (`@@unique([provider, providerEventId])`).
- `OutboxEvent` — Transactional outbox for Inngest handoff (`aggregateType` + `aggregateId`, `idempotencyKey` unique).
