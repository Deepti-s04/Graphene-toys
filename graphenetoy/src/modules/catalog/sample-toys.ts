// Sample catalogue for the landing page until the catalog module reads products from
// PostgreSQL (M2). Prices are integer paise. Nothing here is authoritative: the server
// will own prices, stock and totals (RFC §4.3).
//
// Photos are from Unsplash (Unsplash License), self-hosted in public/images/toys.
// Source photo ids: robot LEPhZkQbUrk, train-track M55JcA9wOG0, fox-plush FfHzsK2VRXM,
// number-blocks GQ327RPuxhI, ludo 3WceTBlUoMs, pastels W_-dyq_6sRs,
// balance-bike mp8BFYf9waU, circuit-kit 3d2AY-7uyoI, red-panda jy_KG5eJbNU,
// soft-blocks -rEgqV3LwsM, alphabet-blocks h3u32l2nNk0 (https://unsplash.com/photos/<id>).
// Replace them with real inventory photos when products are added.

export const AGE_GROUPS = ["0-2", "3-5", "6-8", "9-12", "13+"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export const CATEGORIES = [
  "STEM & Robotics",
  "Building & Blocks",
  "Plush & Dolls",
  "Board Games & Puzzles",
  "Arts & Crafts",
  "Outdoor & Active",
] as const;
export type Category = (typeof CATEGORIES)[number];

export type SampleToy = {
  id: string;
  name: string;
  category: Category;
  ageGroup: AgeGroup;
  pricePaise: number;
  rating: string;
  reviews: number;
  description: string;
  image: string;
  /** CSS object-position, so the toy stays in frame when cropped. */
  imagePosition?: string;
  /** Short label for the hero carousel. */
  reelTag: string;
};

export const AGE_LABELS: Record<AgeGroup, string> = {
  "0-2": "0–2",
  "3-5": "3–5",
  "6-8": "6–8",
  "9-12": "9–12",
  "13+": "13+",
};

export const SAMPLE_TOYS: SampleToy[] = [
  {
    id: "circuit-kit",
    name: "Starter Circuit Kit",
    category: "STEM & Robotics",
    ageGroup: "9-12",
    pricePaise: 249900,
    rating: "4.9",
    reviews: 142,
    description: "Breadboard, LEDs and a programmable board for first projects.",
    image: "/images/toys/circuit-kit.jpg",
    reelTag: "STEM Lab",
  },
  {
    id: "train-track",
    name: "Wooden Train Track",
    category: "Building & Blocks",
    ageGroup: "3-5",
    pricePaise: 229900,
    rating: "4.8",
    reviews: 96,
    description: "Beechwood track loops with colourful magnetic carriages.",
    image: "/images/toys/train-track.jpg",
    imagePosition: "center 75%",
    reelTag: "Track Play",
  },
  {
    id: "fox-plush",
    name: "Fluffy Fox Plush",
    category: "Plush & Dolls",
    ageGroup: "0-2",
    pricePaise: 89900,
    rating: "5.0",
    reviews: 214,
    description: "Extra-soft cuddle buddy for naps and bedtime stories.",
    image: "/images/toys/fox-plush.jpg",
    imagePosition: "center 68%",
    reelTag: "Cute Plush",
  },
  {
    id: "number-blocks",
    name: "Number Blocks Set",
    category: "Building & Blocks",
    ageGroup: "0-2",
    pricePaise: 119900,
    rating: "4.9",
    reviews: 88,
    description: "Chunky wooden blocks for stacking, counting and colours.",
    image: "/images/toys/number-blocks.jpg",
    reelTag: "Wood Play",
  },
  {
    id: "pachisi",
    name: "Pachisi Strategy Game",
    category: "Board Games & Puzzles",
    ageGroup: "13+",
    pricePaise: 69900,
    rating: "4.8",
    reviews: 64,
    description: "Race-and-capture board game for 2–4 players.",
    image: "/images/toys/ludo.jpg",
    reelTag: "Game Night",
  },
  {
    id: "pastel-box",
    name: "Oil Pastel Art Box",
    category: "Arts & Crafts",
    ageGroup: "3-5",
    pricePaise: 54900,
    rating: "4.9",
    reviews: 112,
    description: "48 bold, blendable oil pastels in a sturdy tin.",
    image: "/images/toys/pastels.jpg",
    reelTag: "Creative",
  },
  {
    id: "balance-bike",
    name: "Kids Balance Bike",
    category: "Outdoor & Active",
    ageGroup: "3-5",
    pricePaise: 499900,
    rating: "4.9",
    reviews: 73,
    description: "Lightweight pedal-free bike that builds balance fast.",
    image: "/images/toys/balance-bike.jpg",
    imagePosition: "center 60%",
    reelTag: "Outdoor",
  },
  {
    id: "retro-robot",
    name: "Retro Wind-Up Robot",
    category: "STEM & Robotics",
    ageGroup: "6-8",
    pricePaise: 149900,
    rating: "4.9",
    reviews: 185,
    description: "Classic tin robot that walks with a turn of its key.",
    image: "/images/toys/robot.jpg",
    imagePosition: "center 35%",
    reelTag: "Unique Toy",
  },
];

/** Landing-page artwork that isn't a product. */
export const SITE_IMAGES = {
  mascot: "/images/toys/red-panda.jpg",
  playSquad: "/images/toys/soft-blocks.jpg",
  curated: "/images/toys/alphabet-blocks.jpg",
  ages: {
    "0-2": "/images/toys/fox-plush.jpg",
    "3-5": "/images/toys/train-track.jpg",
    "6-8": "/images/toys/robot.jpg",
    "9-12": "/images/toys/circuit-kit.jpg",
    "13+": "/images/toys/ludo.jpg",
  } satisfies Record<AgeGroup, string>,
} as const;
