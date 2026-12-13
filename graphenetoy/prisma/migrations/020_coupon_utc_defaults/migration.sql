-- 019 seeded coupons with CURRENT_TIMESTAMP, which Postgres stores in the session's time
-- zone. Prisma reads these TIMESTAMP(3) columns as UTC, so on a non-UTC database a coupon
-- looked like it starts hours in the future. Store UTC, like Prisma does.
ALTER TABLE "Coupon" ALTER COLUMN "startsAt" SET DEFAULT (now() AT TIME ZONE 'utc');
ALTER TABLE "Coupon" ALTER COLUMN "createdAt" SET DEFAULT (now() AT TIME ZONE 'utc');
ALTER TABLE "CouponRedemption" ALTER COLUMN "createdAt" SET DEFAULT (now() AT TIME ZONE 'utc');

UPDATE "Coupon"
SET "startsAt" = (now() AT TIME ZONE 'utc') - interval '1 day',
    "createdAt" = now() AT TIME ZONE 'utc',
    "updatedAt" = now() AT TIME ZONE 'utc'
WHERE "id" IN ('cpn_first5', 'cpn_play100', 'cpn_toy10');
