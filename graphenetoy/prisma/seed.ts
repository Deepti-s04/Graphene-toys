import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient, ProductStatus } from "../src/generated/prisma/client";

loadEnvConfig(process.cwd());

if (process.env.NODE_ENV === "production") {
  throw new Error("Refusing to run development seed script in production.");
}

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL or DIRECT_URL must be set to run prisma/seed.ts.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

type SeedProduct = {
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  categorySlug: string;
  brandSlug: string;
  ageMin: number;
  ageMax: number;
  highlights: string[];
  imageUrl: string;
  variants: Array<{
    sku: string;
    name: string;
    attributes: Record<string, string>;
    mrpPaise: number;
    sellingPricePaise: number;
    initialOnHand: number;
  }>;
};

const CATEGORIES = [
  {
    name: "Educational Toys",
    slug: "educational-toys",
    description: "STEM kits, wooden puzzles, and hands-on learning toys.",
    sortOrder: 1,
  },
  {
    name: "Remote Control Toys",
    slug: "remote-control-toys",
    description: "Rechargeable RC vehicles, bots, and stunt toys.",
    sortOrder: 2,
  },
  {
    name: "Board Games",
    slug: "board-games",
    description: "Family strategy and party board games.",
    sortOrder: 3,
  },
  {
    name: "Soft Toys",
    slug: "soft-toys",
    description: "Washable plush companions made with child-safe fabrics.",
    sortOrder: 4,
  },
  {
    name: "Outdoor Toys",
    slug: "outdoor-toys",
    description: "Active backyard and park play gear.",
    sortOrder: 5,
  },
] as const;

const BRANDS = [
  { name: "Graphene Labs", slug: "graphene-labs" },
  { name: "PlayOrbit", slug: "playorbit" },
  { name: "CuddleCraft", slug: "cuddlecraft" },
] as const;

const PRODUCTS: SeedProduct[] = [
  {
    name: "Solar Circuit Explorer Kit",
    slug: "solar-circuit-explorer-kit",
    shortDescription: "Snap-together 24-experiment solar and electronics lab for young builders.",
    description:
      "Hands-on STEM kit with snap connectors, solar panel module, mini motor, and illustrated 24-project workbook designed for curious learners.",
    categorySlug: "educational-toys",
    brandSlug: "graphene-labs",
    ageMin: 7,
    ageMax: 13,
    highlights: ["24 guided experiments", "No soldering required", "Solar + AA dual power"],
    imageUrl: "https://placehold.co/800x800/png?text=Solar+Circuit+Kit",
    variants: [
      {
        sku: "GT-EDU-SOLAR-STD",
        name: "Standard 24-Project Kit",
        attributes: { edition: "Standard", colour: "Cobalt Blue" },
        mrpPaise: 199900,
        sellingPricePaise: 149900,
        initialOnHand: 25,
      },
    ],
  },
  {
    name: "Turbo Drift Stunt RC Buggy",
    slug: "turbo-drift-stunt-rc-buggy",
    shortDescription: "2.4 GHz 4WD all-terrain stunt car with USB-C rechargeable battery.",
    description:
      "High-grip rubber tires, 360-degree spin capability, and interference-free 2.4 GHz remote control for indoor and smooth outdoor tracks.",
    categorySlug: "rc-cars",
    brandSlug: "playorbit",
    ageMin: 6,
    ageMax: 14,
    highlights: ["2.4 GHz remote", "USB-C fast charge", "Shock-absorbing suspension"],
    imageUrl: "https://placehold.co/800x800/png?text=Turbo+Drift+RC",
    variants: [
      {
        sku: "GT-RC-DRIFT-RED",
        name: "Crimson Red",
        attributes: { colour: "Crimson Red", scale: "1:18" },
        mrpPaise: 249900,
        sellingPricePaise: 189900,
        initialOnHand: 18,
      },
      {
        sku: "GT-RC-DRIFT-BLK",
        name: "Graphite Black",
        attributes: { colour: "Graphite Black", scale: "1:18" },
        mrpPaise: 249900,
        sellingPricePaise: 189900,
        initialOnHand: 12,
      },
    ],
  },
  {
    name: "Jungle Trails Strategy Board Game",
    slug: "jungle-trails-strategy-board-game",
    shortDescription: "Fast-paced 2-to-4 player tile-laying adventure for family game night.",
    description:
      "Build winding jungle paths, rescue lost explorers, and outsmart rivals in 25-minute rounds with thick recycled-board tiles.",
    categorySlug: "board-games",
    brandSlug: "graphene-labs",
    ageMin: 8,
    ageMax: 99,
    highlights: ["2-4 players", "25 min playtime", "84 illustrated tiles"],
    imageUrl: "https://placehold.co/800x800/png?text=Jungle+Trails",
    variants: [
      {
        sku: "GT-BG-JUNGLE-01",
        name: "Core Edition",
        attributes: { players: "2-4", language: "English" },
        mrpPaise: 129900,
        sellingPricePaise: 99900,
        initialOnHand: 30,
      },
    ],
  },
  {
    name: "Cloudy Bear Plush Companion",
    slug: "cloudy-bear-plush-companion",
    shortDescription: "Ultra-soft 35 cm hypoallergenic plush bear with stitched safety eyes.",
    description:
      "Crafted with breathable organic cotton outer fabric and machine-washable recycled plush fill, safe for toddlers and cozy naps.",
    categorySlug: "soft-toys",
    brandSlug: "cuddlecraft",
    ageMin: 1,
    ageMax: 8,
    highlights: ["Embroidered eyes", "Machine washable", "35 cm height"],
    imageUrl: "https://placehold.co/800x800/png?text=Cloudy+Bear",
    variants: [
      {
        sku: "GT-PLUSH-BEAR-35",
        name: "35 cm Honey Cream",
        attributes: { colour: "Honey Cream", size: "35 cm" },
        mrpPaise: 89900,
        sellingPricePaise: 69900,
        initialOnHand: 40,
      },
    ],
  },
];

async function bootstrapAdmin() {
  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  if (!adminEmail) {
    console.info("[seed] ADMIN_BOOTSTRAP_EMAIL not set; skipping admin bootstrap.");
    return;
  }

  const adminName = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || "Store Admin";
  const adminPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD;

  if (adminPassword !== undefined && adminPassword.length > 0 && adminPassword.length < 8) {
    throw new Error("ADMIN_BOOTSTRAP_PASSWORD must be at least 8 characters when provided.");
  }

  const existingUser = await prisma.user.findUnique({ where: { email: adminEmail } });
  const adminUser = existingUser
    ? await prisma.user.update({
        where: { id: existingUser.id },
        data: { role: "admin", emailVerified: true },
      })
    : await prisma.user.create({
        data: {
          id: randomUUID(),
          email: adminEmail,
          name: adminName,
          role: "admin",
          emailVerified: true,
        },
      });

  if (adminPassword) {
    const passwordHash = await hashPassword(adminPassword);
    const existingCredential = await prisma.account.findFirst({
      where: { userId: adminUser.id, providerId: "credential" },
    });

    if (existingCredential) {
      await prisma.account.update({
        where: { id: existingCredential.id },
        data: { password: passwordHash },
      });
    } else {
      await prisma.account.create({
        data: {
          id: randomUUID(),
          accountId: adminUser.id,
          providerId: "credential",
          userId: adminUser.id,
          password: passwordHash,
        },
      });
    }
  }

  await prisma.auditLog.create({
    data: {
      actorId: adminUser.id,
      action: "ADMIN_BOOTSTRAPPED",
      targetType: "USER",
      targetId: adminUser.id,
      reason: "Controlled development admin bootstrap",
      metadata: { email: adminEmail, passwordConfigured: Boolean(adminPassword) },
    },
  });

  console.info(`[seed] Admin user bootstrapped for ${adminEmail}.`);
}

async function main() {
  const categoryMap = new Map<string, string>();
  for (const category of CATEGORIES) {
    const record = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        sortOrder: category.sortOrder,
        isActive: true,
      },
      create: category,
    });
    categoryMap.set(record.slug, record.id);
  }

  // Child category example under Remote Control Toys
  const rcParentId = categoryMap.get("remote-control-toys")!;
  const rcCars = await prisma.category.upsert({
    where: { slug: "rc-cars" },
    update: {
      name: "RC Cars",
      description: "High-speed remote control drift and stunt cars.",
      parentId: rcParentId,
      sortOrder: 1,
      isActive: true,
    },
    create: {
      name: "RC Cars",
      slug: "rc-cars",
      description: "High-speed remote control drift and stunt cars.",
      parentId: rcParentId,
      sortOrder: 1,
      isActive: true,
    },
  });
  categoryMap.set(rcCars.slug, rcCars.id);

  const brandMap = new Map<string, string>();
  for (const brand of BRANDS) {
    const record = await prisma.brand.upsert({
      where: { slug: brand.slug },
      update: { name: brand.name, isActive: true },
      create: brand,
    });
    brandMap.set(record.slug, record.id);
  }

  const now = new Date();
  for (const product of PRODUCTS) {
    const categoryId = categoryMap.get(product.categorySlug);
    const brandId = brandMap.get(product.brandSlug);
    if (!categoryId || !brandId) {
      throw new Error(`Missing seed taxonomy for product ${product.slug}`);
    }

    const savedProduct = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        name: product.name,
        shortDescription: product.shortDescription,
        description: product.description,
        categoryId,
        brandId,
        ageMin: product.ageMin,
        ageMax: product.ageMax,
        highlights: product.highlights,
        status: ProductStatus.PUBLISHED,
        publishedAt: now,
      },
      create: {
        name: product.name,
        slug: product.slug,
        shortDescription: product.shortDescription,
        description: product.description,
        categoryId,
        brandId,
        ageMin: product.ageMin,
        ageMax: product.ageMax,
        highlights: product.highlights,
        status: ProductStatus.PUBLISHED,
        publishedAt: now,
      },
    });

    const existingImages = await prisma.productImage.count({
      where: { productId: savedProduct.id },
    });
    if (existingImages === 0) {
      await prisma.productImage.create({
        data: {
          productId: savedProduct.id,
          imageUrl: product.imageUrl,
          altText: product.name,
          sortOrder: 0,
          width: 800,
          height: 800,
        },
      });
    }

    for (const variant of product.variants) {
      const savedVariant = await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        update: {
          productId: savedProduct.id,
          name: variant.name,
          attributes: variant.attributes,
          mrpPaise: variant.mrpPaise,
          sellingPricePaise: variant.sellingPricePaise,
          currency: "INR",
          isActive: true,
        },
        create: {
          productId: savedProduct.id,
          sku: variant.sku,
          name: variant.name,
          attributes: variant.attributes,
          mrpPaise: variant.mrpPaise,
          sellingPricePaise: variant.sellingPricePaise,
          currency: "INR",
          isActive: true,
        },
      });

      const existingInventory = await prisma.inventory.findUnique({
        where: { variantId: savedVariant.id },
      });

      if (!existingInventory) {
        await prisma.$transaction(async (tx) => {
          await tx.inventory.create({
            data: {
              variantId: savedVariant.id,
              onHand: variant.initialOnHand,
              reserved: 0,
              version: 0,
            },
          });

          await tx.inventoryMovement.create({
            data: {
              variantId: savedVariant.id,
              delta: variant.initialOnHand,
              reason: "INITIAL_SEED",
              referenceType: "SEED",
              referenceId: variant.sku,
              notes: "Development seed initial stock",
            },
          });
        });
      }
    }
  }

  await bootstrapAdmin();
  console.info("[seed] Development catalog and inventory seed completed.");
}

main()
  .catch((error) => {
    console.error("[seed] Failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
