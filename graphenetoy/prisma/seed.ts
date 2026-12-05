import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { Prisma, PrismaClient, ProductStatus } from "../src/generated/prisma/client";
import { TOY_DETAILS } from "../src/modules/catalog/sample-toy-details";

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
  /** Local photo under public/. Products without one show the storefront's fallback art. */
  imageUrl?: string;
  /** Defaults to PUBLISHED. DRAFT/ARCHIVED rows test that the storefront hides them. */
  status?: ProductStatus;
  variants: Array<{
    sku: string;
    name: string;
    attributes: Record<string, string>;
    mrpPaise: number;
    sellingPricePaise: number;
    initialOnHand: number;
    /** Defaults to true. Inactive variants must not be listed or sold. */
    isActive?: boolean;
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
  {
    name: "Building Blocks",
    slug: "building-blocks",
    description: "Bricks, magnetic tiles and construction sets.",
    sortOrder: 6,
  },
  {
    name: "Arts & Crafts",
    slug: "arts-and-crafts",
    description: "Colouring, clay, painting and DIY craft kits.",
    sortOrder: 7,
  },
  {
    name: "Baby & Toddler",
    slug: "baby-and-toddler",
    description: "Gentle first toys for little hands, 0 to 3 years.",
    sortOrder: 8,
  },
] as const;

/** Subcategories: [slug, name, description, parent slug, sort order]. */
const SUBCATEGORIES = [
  ["rc-cars", "RC Cars", "High-speed remote control drift and stunt cars.", "remote-control-toys", 1],
  ["drones", "Drones", "Beginner-friendly mini drones with altitude hold.", "remote-control-toys", 2],
  ["puzzles", "Puzzles", "Jigsaws and brain teasers for every age.", "educational-toys", 1],
] as const;

const BRANDS = [
  { name: "Graphene Labs", slug: "graphene-labs" },
  { name: "PlayOrbit", slug: "playorbit" },
  { name: "CuddleCraft", slug: "cuddlecraft" },
  { name: "BrickNest", slug: "bricknest" },
  { name: "Little Sprout", slug: "little-sprout" },
] as const;

const PRODUCTS: SeedProduct[] = [
  // ---- Storefront toys with real photos (public/images/toys, Unsplash License; see
  // ---- src/modules/catalog/sample-toys.ts for photo credits). Listed first = newest.
  {
    name: "Starter Circuit Kit",
    slug: "circuit-kit",
    shortDescription: "Breadboard, LEDs and a programmable board for first projects.",
    description:
      "A friendly first electronics lab: a solderless breadboard, bright LEDs, buzzers and a programmable board with 20 guided projects, from blinking lights to a tiny alarm.",
    categorySlug: "educational-toys",
    brandSlug: "graphene-labs",
    ageMin: 9,
    ageMax: 12,
    highlights: ["20 guided projects", "Solderless breadboard", "Programmable board"],
    imageUrl: "/images/toys/circuit-kit.jpg",
    variants: [
      { sku: "GT-EDU-CIRCUIT-START", name: "Starter kit", attributes: {}, mrpPaise: 299900, sellingPricePaise: 249900, initialOnHand: 26 },
    ],
  },
  {
    name: "Wooden Train Track",
    slug: "train-track",
    shortDescription: "Beechwood track loops with colourful magnetic carriages.",
    description:
      "Smooth beechwood track pieces snap into loops, bridges and crossings. Magnetic carriages link up easily for little hands, and every piece is finished with child-safe paint.",
    categorySlug: "building-blocks",
    brandSlug: "little-sprout",
    ageMin: 3,
    ageMax: 5,
    highlights: ["42 track pieces", "Magnetic carriages", "Beechwood"],
    imageUrl: "/images/toys/train-track.jpg",
    variants: [
      { sku: "GT-BLK-TRAIN-42", name: "42-piece set", attributes: { pieces: "42" }, mrpPaise: 269900, sellingPricePaise: 229900, initialOnHand: 14 },
      { sku: "GT-BLK-TRAIN-80", name: "80-piece set", attributes: { pieces: "80" }, mrpPaise: 419900, sellingPricePaise: 359900, initialOnHand: 4 },
    ],
  },
  {
    name: "Fluffy Fox Plush",
    slug: "fox-plush",
    shortDescription: "Extra-soft cuddle buddy for naps and bedtime stories.",
    description:
      "A silky-soft fox with a bushy tail and embroidered eyes, made to be squeezed. Surface washable and sized just right for a toddler's arms.",
    categorySlug: "soft-toys",
    brandSlug: "cuddlecraft",
    ageMin: 0,
    ageMax: 2,
    highlights: ["Embroidered eyes", "Surface washable", "30 cm tall"],
    imageUrl: "/images/toys/fox-plush.jpg",
    variants: [
      { sku: "GT-PLUSH-FOX-30", name: "30 cm", attributes: {}, mrpPaise: 99900, sellingPricePaise: 89900, initialOnHand: 31 },
    ],
  },
  {
    name: "Number Blocks Set",
    slug: "number-blocks",
    shortDescription: "Chunky wooden blocks for stacking, counting and colours.",
    description:
      "Twenty chunky blocks printed with numbers, dots and colours. Stack them, count them, sort them, then knock the tower down and start again.",
    categorySlug: "baby-and-toddler",
    brandSlug: "little-sprout",
    ageMin: 1,
    ageMax: 3,
    highlights: ["20 blocks", "Numbers and dots", "Rounded corners"],
    imageUrl: "/images/toys/number-blocks.jpg",
    variants: [
      { sku: "GT-BABY-NUMBLOCK-20", name: "20 blocks", attributes: {}, mrpPaise: 139900, sellingPricePaise: 119900, initialOnHand: 22 },
    ],
  },
  {
    name: "Pachisi Strategy Game",
    slug: "pachisi",
    shortDescription: "Race-and-capture board game for 2–4 players.",
    description:
      "The classic race-and-capture game on a sturdy folding board with wooden tokens and dice. Easy to learn, endlessly replayable, great for family evenings.",
    categorySlug: "board-games",
    brandSlug: "playorbit",
    ageMin: 6,
    ageMax: 99,
    highlights: ["2-4 players", "Wooden tokens", "Folding board"],
    imageUrl: "/images/toys/ludo.jpg",
    variants: [
      { sku: "GT-BG-PACHISI", name: "Standard", attributes: {}, mrpPaise: 79900, sellingPricePaise: 69900, initialOnHand: 3 },
    ],
  },
  {
    name: "Oil Pastel Art Box",
    slug: "pastel-box",
    shortDescription: "48 bold, blendable oil pastels in a sturdy tin.",
    description:
      "Forty-eight creamy oil pastels that glide on paper, card and wood. Non-toxic, blendable and packed in a tin that survives school bags.",
    categorySlug: "arts-and-crafts",
    brandSlug: "little-sprout",
    ageMin: 3,
    ageMax: 12,
    highlights: ["48 colours", "Non-toxic", "Metal tin"],
    imageUrl: "/images/toys/pastels.jpg",
    variants: [
      { sku: "GT-ART-PASTEL-48", name: "48 colours", attributes: {}, mrpPaise: 54900, sellingPricePaise: 54900, initialOnHand: 40 },
    ],
  },
  {
    name: "Kids Balance Bike",
    slug: "balance-bike",
    shortDescription: "Lightweight pedal-free bike that builds balance fast.",
    description:
      "A 3 kg pedal-free bike with puncture-proof tyres and an adjustable seat. Kids learn to balance first, so the switch to pedals comes naturally.",
    categorySlug: "outdoor-toys",
    brandSlug: "playorbit",
    ageMin: 2,
    ageMax: 5,
    highlights: ["3 kg frame", "Puncture-proof tyres", "Adjustable seat"],
    imageUrl: "/images/toys/balance-bike.jpg",
    variants: [
      { sku: "GT-OUT-BALBIKE-RED", name: "Cherry Red", attributes: { colour: "Cherry Red" }, mrpPaise: 599900, sellingPricePaise: 499900, initialOnHand: 6 },
      { sku: "GT-OUT-BALBIKE-BLU", name: "Sky Blue", attributes: { colour: "Sky Blue" }, mrpPaise: 599900, sellingPricePaise: 499900, initialOnHand: 0 },
    ],
  },
  {
    name: "Retro Wind-Up Robot",
    slug: "retro-robot",
    shortDescription: "Classic tin robot that walks with a turn of its key.",
    description:
      "A nostalgic tin robot with a clockwork motor: wind the key and it marches across the table. No batteries, just gears you can hear working.",
    categorySlug: "educational-toys",
    brandSlug: "graphene-labs",
    ageMin: 6,
    ageMax: 12,
    highlights: ["Clockwork motor", "No batteries", "Tin body"],
    imageUrl: "/images/toys/robot.jpg",
    variants: [
      { sku: "GT-EDU-TINROBOT", name: "Standard", attributes: {}, mrpPaise: 179900, sellingPricePaise: 149900, initialOnHand: 2 },
    ],
  },
  {
    name: "Red Panda Plush",
    slug: "red-panda-plush",
    shortDescription: "Pocket-sized red panda with a striped fluffy tail.",
    description:
      "A fuzzy little red panda with a ringed tail and tiny paws, sized for backpacks and bedtime. Soft, light and stitched to last.",
    categorySlug: "soft-toys",
    brandSlug: "cuddlecraft",
    ageMin: 0,
    ageMax: 10,
    highlights: ["18 cm", "Striped tail", "Stitched features"],
    imageUrl: "/images/toys/red-panda.jpg",
    variants: [
      { sku: "GT-PLUSH-REDPANDA", name: "18 cm", attributes: {}, mrpPaise: 79900, sellingPricePaise: 64900, initialOnHand: 27 },
    ],
  },
  {
    name: "Giant Soft Play Blocks",
    slug: "giant-soft-play-blocks",
    shortDescription: "Big foam blocks for forts, towers and tumbling.",
    description:
      "Twelve oversized foam blocks with wipe-clean covers. Build forts and stepping paths, or stack a tower taller than you and topple it safely.",
    categorySlug: "baby-and-toddler",
    brandSlug: "bricknest",
    ageMin: 1,
    ageMax: 6,
    highlights: ["12 blocks", "Wipe-clean covers", "Lightweight foam"],
    imageUrl: "/images/toys/soft-blocks.jpg",
    variants: [
      { sku: "GT-BABY-SOFTBLOCK-12", name: "12 blocks", attributes: {}, mrpPaise: 549900, sellingPricePaise: 449900, initialOnHand: 8 },
    ],
  },
  {
    name: "Wooden Alphabet Blocks",
    slug: "alphabet-blocks",
    shortDescription: "Classic letter and number blocks in natural wood.",
    description:
      "Thirty solid wood blocks carved with letters, numbers and pictures. A timeless first set for spelling games, counting and tall towers.",
    categorySlug: "building-blocks",
    brandSlug: "little-sprout",
    ageMin: 2,
    ageMax: 6,
    highlights: ["30 blocks", "Letters and numbers", "Solid wood"],
    imageUrl: "/images/toys/alphabet-blocks.jpg",
    variants: [
      { sku: "GT-BLK-ALPHA-30", name: "30 blocks", attributes: {}, mrpPaise: 109900, sellingPricePaise: 89900, initialOnHand: 19 },
    ],
  },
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
  // ---- Extra dummy catalogue for local API testing. Covers price ranges, low and
  // ---- zero stock, an inactive variant, and DRAFT/ARCHIVED products that must stay hidden.
  {
    name: "Rainbow Magnetic Tiles 60-Piece Set",
    slug: "rainbow-magnetic-tiles-60",
    shortDescription: "Translucent magnetic building tiles for towers, castles and 3D shapes.",
    description:
      "Sixty food-grade ABS tiles with strong rivet-sealed magnets. Build windows, rockets and geometry models; the colours glow when held to sunlight.",
    categorySlug: "building-blocks",
    brandSlug: "bricknest",
    ageMin: 3,
    ageMax: 10,
    highlights: ["60 pieces", "Rivet-sealed magnets", "Storage bag included"],
    variants: [
      { sku: "GT-BLK-MAGTILE-60", name: "60 pieces", attributes: { pieces: "60" }, mrpPaise: 299900, sellingPricePaise: 239900, initialOnHand: 22 },
      { sku: "GT-BLK-MAGTILE-100", name: "100 pieces", attributes: { pieces: "100" }, mrpPaise: 449900, sellingPricePaise: 379900, initialOnHand: 9 },
    ],
  },
  {
    name: "City Fire Station Brick Set",
    slug: "city-fire-station-brick-set",
    shortDescription: "520-piece fire station with a ladder truck and three minifigures.",
    description:
      "Compatible building bricks with an opening garage, working ladder and step-by-step picture instructions. Great for imaginative rescue play.",
    categorySlug: "building-blocks",
    brandSlug: "bricknest",
    ageMin: 6,
    ageMax: 12,
    highlights: ["520 pieces", "3 minifigures", "Picture instructions"],
    variants: [
      { sku: "GT-BLK-FIRE-520", name: "Standard", attributes: { pieces: "520" }, mrpPaise: 349900, sellingPricePaise: 299900, initialOnHand: 3 },
    ],
  },
  {
    name: "Jumbo Wooden Building Blocks",
    slug: "jumbo-wooden-building-blocks",
    shortDescription: "40 smooth, chunky blocks in natural and painted finishes.",
    description:
      "Sustainably sourced neem wood blocks, sanded smooth and finished with water-based paints. Sized for small hands to stack, sort and knock down.",
    categorySlug: "building-blocks",
    brandSlug: "little-sprout",
    ageMin: 1,
    ageMax: 5,
    highlights: ["40 blocks", "Water-based paints", "Neem wood"],
    variants: [
      { sku: "GT-BLK-WOOD-40", name: "40 blocks", attributes: { pieces: "40" }, mrpPaise: 149900, sellingPricePaise: 119900, initialOnHand: 35 },
    ],
  },
  {
    name: "Sky Hopper Mini Drone",
    slug: "sky-hopper-mini-drone",
    shortDescription: "Palm-sized indoor drone with altitude hold and one-key take-off.",
    description:
      "Prop guards on every rotor, headless mode for easy steering, and three speed settings. Includes two batteries for around 14 minutes of flight.",
    categorySlug: "drones",
    brandSlug: "playorbit",
    ageMin: 10,
    ageMax: 16,
    highlights: ["Altitude hold", "Prop guards", "2 batteries"],
    variants: [
      { sku: "GT-RC-DRONE-SKY", name: "Sky Blue", attributes: { colour: "Sky Blue" }, mrpPaise: 349900, sellingPricePaise: 279900, initialOnHand: 0 },
    ],
  },
  {
    name: "Rock Crawler Monster Truck",
    slug: "rock-crawler-monster-truck",
    shortDescription: "Waterproof 1:16 off-road crawler with independent suspension.",
    description:
      "Big balloon tyres, splash-proof electronics and a 2.4 GHz controller with 50 metre range. Climbs kerbs, sand and grass with ease.",
    categorySlug: "rc-cars",
    brandSlug: "playorbit",
    ageMin: 8,
    ageMax: 16,
    highlights: ["Splash-proof", "50 m range", "1:16 scale"],
    variants: [
      { sku: "GT-RC-CRAWL-GRN", name: "Jungle Green", attributes: { colour: "Jungle Green" }, mrpPaise: 399900, sellingPricePaise: 329900, initialOnHand: 7 },
      { sku: "GT-RC-CRAWL-ORG", name: "Sunset Orange", attributes: { colour: "Sunset Orange" }, mrpPaise: 399900, sellingPricePaise: 329900, initialOnHand: 2 },
      // Discontinued colour: must not appear in listings, detail or price ranges.
      { sku: "GT-RC-CRAWL-PNK", name: "Bubblegum Pink", attributes: { colour: "Bubblegum Pink" }, mrpPaise: 399900, sellingPricePaise: 99900, initialOnHand: 50, isActive: false },
    ],
  },
  {
    name: "World Map 100-Piece Floor Puzzle",
    slug: "world-map-floor-puzzle-100",
    shortDescription: "Giant 90 cm floor puzzle with animals and landmarks of every continent.",
    description:
      "Extra-thick recycled board pieces with a wipe-clean finish. A fact poster in the box helps children learn countries as they build.",
    categorySlug: "puzzles",
    brandSlug: "graphene-labs",
    ageMin: 5,
    ageMax: 10,
    highlights: ["100 pieces", "90 x 60 cm", "Fact poster"],
    variants: [
      { sku: "GT-EDU-PZL-WORLD", name: "100 pieces", attributes: { pieces: "100" }, mrpPaise: 79900, sellingPricePaise: 59900, initialOnHand: 28 },
    ],
  },
  {
    name: "Shape Sorter Wooden Puzzle Box",
    slug: "shape-sorter-wooden-puzzle-box",
    shortDescription: "Twelve chunky shapes, four colours, one happy click.",
    description:
      "A first puzzle that teaches shapes and colours. Rounded edges, non-toxic paint, and a lid that slides open to collect all the pieces.",
    categorySlug: "baby-and-toddler",
    brandSlug: "little-sprout",
    ageMin: 1,
    ageMax: 3,
    highlights: ["12 shapes", "Non-toxic paint", "Sliding lid"],
    variants: [
      { sku: "GT-BABY-SORTER", name: "Standard", attributes: {}, mrpPaise: 69900, sellingPricePaise: 54900, initialOnHand: 45 },
    ],
  },
  {
    name: "Musical Activity Cube",
    slug: "musical-activity-cube",
    shortDescription: "Five-sided play cube with a xylophone, gears, beads and a mirror.",
    description:
      "Keeps busy fingers learning: spin the gears, slide the beads, tap the xylophone and peek in the baby-safe mirror.",
    categorySlug: "baby-and-toddler",
    brandSlug: "little-sprout",
    ageMin: 0,
    ageMax: 3,
    highlights: ["5 activity sides", "Baby-safe mirror", "Wooden xylophone"],
    variants: [
      { sku: "GT-BABY-CUBE", name: "Standard", attributes: {}, mrpPaise: 189900, sellingPricePaise: 159900, initialOnHand: 14 },
    ],
  },
  {
    name: "Bath Time Stacking Boats",
    slug: "bath-time-stacking-boats",
    shortDescription: "Four nesting boats that float, pour and sprinkle water.",
    description:
      "BPA-free soft plastic boats with drain holes so nothing stays soggy. They stack into a tower and double as pouring cups.",
    categorySlug: "baby-and-toddler",
    brandSlug: "cuddlecraft",
    ageMin: 0,
    ageMax: 4,
    highlights: ["BPA-free", "Drains fully", "Stacks into a tower"],
    variants: [
      { sku: "GT-BABY-BOATS-4", name: "Set of 4", attributes: {}, mrpPaise: 49900, sellingPricePaise: 39900, initialOnHand: 60 },
    ],
  },
  {
    name: "Ocean Friends Plush Whale",
    slug: "ocean-friends-plush-whale",
    shortDescription: "Huggable blue whale plush in three sizes.",
    description:
      "Silky minky fabric, embroidered smile and a weighted belly so it sits upright. Surface washable and gentle on sensitive skin.",
    categorySlug: "soft-toys",
    brandSlug: "cuddlecraft",
    ageMin: 0,
    ageMax: 10,
    highlights: ["Minky fabric", "Embroidered features", "Three sizes"],
    variants: [
      { sku: "GT-PLUSH-WHALE-S", name: "Small 25 cm", attributes: { size: "25 cm" }, mrpPaise: 59900, sellingPricePaise: 49900, initialOnHand: 20 },
      { sku: "GT-PLUSH-WHALE-M", name: "Medium 45 cm", attributes: { size: "45 cm" }, mrpPaise: 99900, sellingPricePaise: 84900, initialOnHand: 4 },
      { sku: "GT-PLUSH-WHALE-L", name: "Large 70 cm", attributes: { size: "70 cm" }, mrpPaise: 179900, sellingPricePaise: 149900, initialOnHand: 0 },
    ],
  },
  {
    name: "Sleepy Bunny Night Light Plush",
    slug: "sleepy-bunny-night-light-plush",
    shortDescription: "Soft bunny with a warm glow-belly and 20-minute auto-off.",
    description:
      "Press the paw for a gentle amber glow and soft lullabies. Rechargeable over USB-C; the light unit removes for washing.",
    categorySlug: "soft-toys",
    brandSlug: "cuddlecraft",
    ageMin: 0,
    ageMax: 6,
    highlights: ["Auto-off timer", "USB-C rechargeable", "Removable light"],
    variants: [
      { sku: "GT-PLUSH-BUNNY-NL", name: "Lavender", attributes: { colour: "Lavender" }, mrpPaise: 129900, sellingPricePaise: 129900, initialOnHand: 16 },
    ],
  },
  {
    name: "Space Race Family Board Game",
    slug: "space-race-family-board-game",
    shortDescription: "Race rockets to the moon, dodge asteroids and trade fuel cards.",
    description:
      "A cooperative-competitive game for 2 to 5 players. Quick to learn with a 10-minute teach, and a kids' rule card for younger players.",
    categorySlug: "board-games",
    brandSlug: "playorbit",
    ageMin: 6,
    ageMax: 99,
    highlights: ["2-5 players", "30 min playtime", "Kids' rule card"],
    variants: [
      { sku: "GT-BG-SPACE-01", name: "English", attributes: { language: "English" }, mrpPaise: 109900, sellingPricePaise: 89900, initialOnHand: 19 },
      { sku: "GT-BG-SPACE-HI", name: "Hindi", attributes: { language: "Hindi" }, mrpPaise: 109900, sellingPricePaise: 89900, initialOnHand: 8 },
    ],
  },
  {
    name: "Word Builder Letter Tiles Game",
    slug: "word-builder-letter-tiles-game",
    shortDescription: "Fast word game with 120 wooden letter tiles and no board needed.",
    description:
      "Race to build connecting words from your tiles. Great for spelling practice, with easy and challenge modes on the rule sheet.",
    categorySlug: "board-games",
    brandSlug: "graphene-labs",
    ageMin: 7,
    ageMax: 99,
    highlights: ["120 wooden tiles", "Travel pouch", "Easy and challenge modes"],
    variants: [
      { sku: "GT-BG-WORD-120", name: "Standard", attributes: {}, mrpPaise: 79900, sellingPricePaise: 64900, initialOnHand: 1 },
    ],
  },
  {
    name: "Junior Chemistry Lab",
    slug: "junior-chemistry-lab",
    shortDescription: "30 safe experiments: volcanoes, colour changes and crystal growing.",
    description:
      "Kitchen-safe ingredients, child-sized goggles and a full-colour lab book that explains the science behind each reaction. Adult supervision recommended.",
    categorySlug: "educational-toys",
    brandSlug: "graphene-labs",
    ageMin: 8,
    ageMax: 14,
    highlights: ["30 experiments", "Goggles included", "Lab book"],
    variants: [
      { sku: "GT-EDU-CHEM-30", name: "Standard", attributes: {}, mrpPaise: 179900, sellingPricePaise: 139900, initialOnHand: 11 },
    ],
  },
  {
    name: "Code-a-Bot Coding Robot",
    slug: "code-a-bot-coding-robot",
    shortDescription: "Screen-free coding robot programmed with arrow cards.",
    description:
      "Lay out arrow cards, press go, and watch the robot follow your sequence. Teaches loops and debugging through play; app mode unlocks block coding.",
    categorySlug: "educational-toys",
    brandSlug: "graphene-labs",
    ageMin: 4,
    ageMax: 9,
    highlights: ["Screen-free start", "40 coding cards", "App block coding"],
    variants: [
      { sku: "GT-EDU-CODEBOT", name: "Standard", attributes: {}, mrpPaise: 449900, sellingPricePaise: 399900, initialOnHand: 6 },
    ],
  },
  {
    name: "Mega Art Studio Case",
    slug: "mega-art-studio-case",
    shortDescription: "150-piece art set with crayons, sketch pens, watercolours and pastels.",
    description:
      "Everything in one wipe-clean carry case. Washable, non-toxic colours that are safe for little artists and easy on parents.",
    categorySlug: "arts-and-crafts",
    brandSlug: "little-sprout",
    ageMin: 4,
    ageMax: 12,
    highlights: ["150 pieces", "Washable colours", "Carry case"],
    variants: [
      { sku: "GT-ART-STUDIO-150", name: "150 pieces", attributes: { pieces: "150" }, mrpPaise: 149900, sellingPricePaise: 99900, initialOnHand: 32 },
    ],
  },
  {
    name: "Air-Dry Clay Creature Kit",
    slug: "air-dry-clay-creature-kit",
    shortDescription: "Sculpt and paint six cute creatures, no oven needed.",
    description:
      "Soft, light clay that dries overnight, plus paints, googly eyes and a sculpting tool. Picture guide for a panda, fox, owl, turtle, unicorn and dino.",
    categorySlug: "arts-and-crafts",
    brandSlug: "little-sprout",
    ageMin: 6,
    ageMax: 12,
    highlights: ["6 creature guides", "Air-dries overnight", "Paints included"],
    variants: [
      { sku: "GT-ART-CLAY-6", name: "Standard", attributes: {}, mrpPaise: 69900, sellingPricePaise: 69900, initialOnHand: 0 },
    ],
  },
  {
    name: "Bubble Blaster Garden Machine",
    slug: "bubble-blaster-garden-machine",
    shortDescription: "Battery bubble machine that makes hundreds of bubbles a minute.",
    description:
      "Fill, switch on and let the garden fill with bubbles. Leak-proof tank, two speeds and a 500 ml bottle of non-toxic bubble solution included.",
    categorySlug: "outdoor-toys",
    brandSlug: "playorbit",
    ageMin: 3,
    ageMax: 10,
    highlights: ["Two speeds", "Leak-proof tank", "500 ml solution"],
    variants: [
      { sku: "GT-OUT-BUBBLE", name: "Standard", attributes: {}, mrpPaise: 89900, sellingPricePaise: 74900, initialOnHand: 24 },
    ],
  },
  {
    name: "Kick Scooter with Light-Up Wheels",
    slug: "kick-scooter-light-up-wheels",
    shortDescription: "Three-wheel lean-to-steer scooter with height-adjustable handle.",
    description:
      "Wide anti-slip deck, rear brake, and LED wheels that light up as they roll. The handle grows with your child across four heights.",
    categorySlug: "outdoor-toys",
    brandSlug: "playorbit",
    ageMin: 3,
    ageMax: 8,
    highlights: ["LED wheels", "4 handle heights", "Supports 50 kg"],
    variants: [
      { sku: "GT-OUT-SCOOT-BLU", name: "Ocean Blue", attributes: { colour: "Ocean Blue" }, mrpPaise: 249900, sellingPricePaise: 199900, initialOnHand: 10 },
      { sku: "GT-OUT-SCOOT-PNK", name: "Flamingo Pink", attributes: { colour: "Flamingo Pink" }, mrpPaise: 249900, sellingPricePaise: 199900, initialOnHand: 5 },
    ],
  },
  {
    name: "Holiday Robot Advent Calendar",
    slug: "holiday-robot-advent-calendar",
    shortDescription: "Draft listing: 24 mini robot builds, one for each day.",
    description: "Not yet published. Used to check that DRAFT products never reach the storefront.",
    categorySlug: "building-blocks",
    brandSlug: "bricknest",
    ageMin: 6,
    ageMax: 12,
    highlights: ["24 builds"],
    status: ProductStatus.DRAFT,
    variants: [
      { sku: "GT-BLK-ADVENT-24", name: "Standard", attributes: {}, mrpPaise: 299900, sellingPricePaise: 249900, initialOnHand: 40 },
    ],
  },
  {
    name: "Classic Yo-Yo (Retired)",
    slug: "classic-yo-yo-retired",
    shortDescription: "Archived listing kept for order history.",
    description: "No longer sold. Used to check that ARCHIVED products never reach the storefront.",
    categorySlug: "outdoor-toys",
    brandSlug: "playorbit",
    ageMin: 6,
    ageMax: 14,
    highlights: ["Ball bearing"],
    status: ProductStatus.ARCHIVED,
    variants: [
      { sku: "GT-OUT-YOYO", name: "Standard", attributes: {}, mrpPaise: 29900, sellingPricePaise: 19900, initialOnHand: 12 },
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

/**
 * Product-page tabs (ADR-017) for Deepti's photographed toys, from her sample details.
 * Those values are illustrative (see sample-toy-details.ts): confirm against the real
 * product and its certification paperwork before launch.
 */
function detailColumns(slug: string) {
  const details = TOY_DETAILS[slug];
  return {
    playSteps: details?.playSteps ?? Prisma.DbNull,
    boxContents: details?.inTheBox.length ? details.inTheBox : Prisma.DbNull,
    specifications: details?.specs.length ? details.specs : Prisma.DbNull,
    safetyNotes: details?.safety.length ? details.safety : Prisma.DbNull,
  };
}

/**
 * DEVELOPMENT FIXTURES, not real customer reviews: a few reviews from `.test` accounts so
 * the ratings section can be seen and tested locally. This script refuses to run in
 * production (top of file), so they never reach the live store.
 */
const DEV_REVIEWERS = [
  { email: "reviewer.one@graphenetoy.test", name: "Aarav Mehta" },
  { email: "reviewer.two@graphenetoy.test", name: "Isha Kapoor" },
  { email: "reviewer.three@graphenetoy.test", name: "Rohan Iyer" },
  { email: "reviewer.four@graphenetoy.test", name: "Meera Nair" },
] as const;

const DEV_REVIEWS: { slug: string; reviewer: number; rating: number; title: string; body: string; verified: boolean }[] = [
  { slug: "train-track", reviewer: 0, rating: 5, title: "Builds a new loop every day", body: "Pieces click together firmly and the magnets hold the carriages well. (Dev fixture review.)", verified: true },
  { slug: "train-track", reviewer: 1, rating: 4, title: "Lovely wood, wish it had more curves", body: "Good finish and no splinters. A few more curved pieces would make bigger layouts. (Dev fixture review.)", verified: true },
  { slug: "train-track", reviewer: 2, rating: 5, title: "Our 4-year-old's favourite", body: "Plays with it most evenings. (Dev fixture review.)", verified: false },
  { slug: "train-track", reviewer: 3, rating: 3, title: "Nice but the box was dented", body: "Toy itself is fine. Packaging arrived a bit crushed. (Dev fixture review.)", verified: true },
  { slug: "fox-plush", reviewer: 0, rating: 5, title: "So soft", body: "Washed well on a gentle cycle. (Dev fixture review.)", verified: true },
  { slug: "fox-plush", reviewer: 2, rating: 4, title: "Smaller than expected", body: "Cute and well stitched, a little smaller than the photo suggested. (Dev fixture review.)", verified: false },
  { slug: "circuit-kit", reviewer: 1, rating: 5, title: "Great first electronics kit", body: "The picture guide is easy to follow. (Dev fixture review.)", verified: true },
  { slug: "circuit-kit", reviewer: 3, rating: 2, title: "One LED didn't work", body: "Support replaced it, but it was a let-down on day one. (Dev fixture review.)", verified: true },
];

async function seedDevReviews() {
  const users = [];
  for (const reviewer of DEV_REVIEWERS) {
    users.push(
      await prisma.user.upsert({
        where: { email: reviewer.email },
        update: {},
        create: { id: randomUUID(), email: reviewer.email, name: reviewer.name, role: "customer", emailVerified: true },
      }),
    );
  }
  for (const review of DEV_REVIEWS) {
    const product = await prisma.product.findUnique({ where: { slug: review.slug }, select: { id: true } });
    if (!product) continue;
    const userId = users[review.reviewer].id;
    const data = { rating: review.rating, title: review.title, body: review.body, verifiedPurchase: review.verified };
    await prisma.review.upsert({
      where: { productId_userId: { productId: product.id, userId } },
      update: data,
      create: { ...data, productId: product.id, userId },
    });
  }
  console.info(`[seed] ${DEV_REVIEWS.length} development fixture reviews.`);
}

/**
 * Development-only verified shopper for trying sign-in and checkout locally (ADR-016).
 * Never created in production. The `.test` domain can't receive mail.
 */
export const DEV_TEST_CUSTOMER = {
  email: "test.shopper@graphenetoy.test",
  password: "Toybox-Test-2026",
  name: "Test Shopper",
} as const;

async function seedDevTestCustomer() {
  if (process.env.NODE_ENV === "production") return;
  const { email, password, name } = DEV_TEST_CUSTOMER;
  const user = await prisma.user.upsert({
    where: { email },
    update: { emailVerified: true },
    create: { id: randomUUID(), email, name, role: "customer", emailVerified: true },
  });
  const passwordHash = await hashPassword(password);
  const credential = await prisma.account.findFirst({ where: { userId: user.id, providerId: "credential" } });
  if (credential) {
    await prisma.account.update({ where: { id: credential.id }, data: { password: passwordHash } });
  } else {
    await prisma.account.create({
      data: { id: randomUUID(), accountId: user.id, providerId: "credential", userId: user.id, password: passwordHash },
    });
  }
  console.info(`[seed] Development test shopper ready: ${email} (password in prisma/seed.ts).`);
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

  for (const [slug, name, description, parentSlug, sortOrder] of SUBCATEGORIES) {
    const parentId = categoryMap.get(parentSlug)!;
    const record = await prisma.category.upsert({
      where: { slug },
      update: { name, description, parentId, sortOrder, isActive: true },
      create: { slug, name, description, parentId, sortOrder, isActive: true },
    });
    categoryMap.set(record.slug, record.id);
  }

  const brandMap = new Map<string, string>();
  for (const brand of BRANDS) {
    const record = await prisma.brand.upsert({
      where: { slug: brand.slug },
      update: { name: brand.name, isActive: true },
      create: brand,
    });
    brandMap.set(record.slug, record.id);
  }

  const now = Date.now();
  for (const [index, product] of PRODUCTS.entries()) {
    // Spread publish dates one day apart so "newest" sorting has a stable, visible order.
    const publishedAt = new Date(now - index * 24 * 60 * 60 * 1000);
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
        ...detailColumns(product.slug),
        status: product.status ?? ProductStatus.PUBLISHED,
        publishedAt: (product.status ?? ProductStatus.PUBLISHED) === ProductStatus.PUBLISHED ? publishedAt : null,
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
        ...detailColumns(product.slug),
        status: product.status ?? ProductStatus.PUBLISHED,
        publishedAt: (product.status ?? ProductStatus.PUBLISHED) === ProductStatus.PUBLISHED ? publishedAt : null,
      },
    });

    // Images follow the seed exactly, so re-running it replaces stale URLs.
    await prisma.productImage.deleteMany({ where: { productId: savedProduct.id } });
    if (product.imageUrl) {
      await prisma.productImage.create({
        data: {
          productId: savedProduct.id,
          imageUrl: product.imageUrl,
          altText: product.name,
          sortOrder: 0,
          width: 1200,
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
          isActive: variant.isActive ?? true,
        },
        create: {
          productId: savedProduct.id,
          sku: variant.sku,
          name: variant.name,
          attributes: variant.attributes,
          mrpPaise: variant.mrpPaise,
          sellingPricePaise: variant.sellingPricePaise,
          currency: "INR",
          isActive: variant.isActive ?? true,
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
  await seedDevTestCustomer();
  await seedDevReviews();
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
