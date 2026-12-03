# GrapheneToy

Single-store India-focused toy e-commerce platform built as a Next.js App Router modular monolith (`RFC TSE-SD-001` / `TSE-DB-001`).

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **UI:** Tailwind CSS v4 + shadcn/ui (`base-nova`)
- **Database & ORM:** Neon PostgreSQL + Prisma ORM 7 (`prisma7.config.ts`)
- **Auth:** Better Auth (`admin` plugin, Prisma adapter)
- **Async & Cache:** Inngest + Upstash Redis
- **Payments & Shipping:** Razorpay + Delhivery B2C

## Getting Started

1. Copy `.env.example` to `.env.local` and fill in your credentials (never commit secrets):

```bash
cp .env.example .env.local
```

2. Generate the Prisma client and apply ordered database migrations:

```bash
npm run db:generate
npx prisma migrate deploy --config prisma7.config.ts
```

3. Seed development catalog & inventory data (refuses to run when `NODE_ENV=production`; optionally set `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` in `.env.local` to bootstrap a dev admin user):

```bash
npm run db:seed
```

4. Start the development server:

```bash
npm run dev
```

## Database & Verification Commands

- `npx prisma format` / `npx prisma validate` — format and validate `prisma/schema.prisma`
- `npm run db:generate` — generate Prisma Client into `src/generated/prisma`
- `npm run test:db` — run PostgreSQL migration, FK, constraint, snapshot, and concurrent reservation tests against an in-process PostgreSQL instance (`PGlite`)
- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint check
- `npm run build` — production Next.js build

See [prisma/ERD.md](prisma/ERD.md) and [Toy_Store_Database_Schema_Design.md](Toy_Store_Database_Schema_Design.md) for the entity-relationship diagram and schema specification.
