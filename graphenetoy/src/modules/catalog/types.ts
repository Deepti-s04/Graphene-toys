/**
 * Catalog API contract: what /api/products, /api/products/[slug], /api/categories and
 * /api/brands return. Safe to import from Client Components (types only).
 *
 * Money is integer paise (₹1 = 100 paise); format it in the UI, never do float maths.
 * Availability is a live hint for display. It is re-checked at checkout and never
 * reserves stock.
 */

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export type Availability = {
  status: StockStatus;
  /** Units left; only set when status is "low_stock", for "Only 3 left". */
  stockLeft: number | null;
};

export type Money = {
  pricePaise: number;
  /** List price. Equal to pricePaise when there's no discount. */
  mrpPaise: number;
  /** Whole percent off MRP, 0 when not discounted. */
  discountPercent: number;
  currency: string;
};

export type ImageDto = {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
};

export type CategoryRef = { slug: string; name: string };
export type BrandRef = { slug: string; name: string };

/** One tile in a listing or search result. */
export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  /** Amazon India listing id, when the toy has one. */
  amazonAsin: string | null;
  category: CategoryRef;
  brand: BrandRef | null;
  ageMin: number | null;
  ageMax: number | null;
  /** Cheapest active variant. `priceVaries` means other variants cost more ("From ₹…"). */
  price: Money;
  priceVaries: boolean;
  /** The cheapest active variant (the one `price` describes). */
  variantId: string;
  variantCount: number;
  /** Across all active variants: in stock if any variant can be bought. */
  availability: Availability;
  image: ImageDto | null;
  /** Published reviews (listing pages only; omitted elsewhere). Average to one decimal. */
  rating?: { average: number; count: number };
};

/** A newest toy for the landing hero: public content only, no price or stock. */
export type NewArrival = {
  slug: string;
  name: string;
  categoryName: string;
  image: { url: string; alt: string };
  /** Where the card links. Defaults to the product page; set for stand-in cards. */
  href?: string;
};

export type ProductSort = "relevance" | "newest" | "price_asc" | "price_desc" | "name_asc";

export type ProductListResponse = {
  items: ProductCard[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  /** The sort actually applied ("relevance" only applies when there is a search query). */
  sort: ProductSort;
};

export type VariantDto = {
  id: string;
  sku: string;
  name: string | null;
  /** Selectable options, e.g. { colour: "Crimson Red", scale: "1:18" }. */
  attributes: Record<string, string>;
  price: Money;
  availability: Availability;
};

export type ProductDetail = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  /** Amazon India listing id, when the toy has one. */
  amazonAsin: string | null;
  description: string;
  highlights: string[];
  /** Product page tabs (ADR-017). Empty when the product has none. */
  playSteps: string[];
  boxContents: string[];
  specifications: { label: string; value: string }[];
  safetyNotes: string[];
  ageMin: number | null;
  ageMax: number | null;
  category: CategoryRef;
  /** Root → current category, for breadcrumbs. */
  breadcrumbs: CategoryRef[];
  brand: BrandRef | null;
  images: (ImageDto & { variantId: string | null })[];
  variants: VariantDto[];
  /**
   * Attribute names whose values differ between variants, with the values in order:
   * { colour: ["Crimson Red", "Graphite Black"] }. Drives the variant picker.
   */
  options: Record<string, string[]>;
  priceRange: { minPaise: number; maxPaise: number; currency: string };
  availability: Availability;
  updatedAt: string;
};

export type CategoryNode = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  /** Published products in this category and all its subcategories. */
  productCount: number;
  children: CategoryNode[];
};

export type BrandDto = {
  slug: string;
  name: string;
  logoUrl: string | null;
  productCount: number;
};

/**
 * One variant as the bag/checkout needs it, read live (never cached): current price,
 * stock and the most the shopper can take. Variants that are inactive, unpublished or
 * unknown are simply left out of the response.
 */
export type BagVariantDto = {
  variantId: string;
  productSlug: string;
  productName: string;
  /** e.g. "Sky Blue" or "80 pieces"; null when the product has only one option. */
  optionLabel: string | null;
  sku: string;
  image: ImageDto | null;
  price: Money;
  availability: Availability;
  /** min(sellable stock, MAX_LINE_QTY); 0 when sold out. */
  maxQty: number;
};

/** Header search suggestions (ADR-032): matching types (categories) and the best few toys. */
export type SearchSuggestions = {
  types: { slug: string; name: string; parentName: string | null }[];
  products: {
    slug: string;
    name: string;
    categoryName: string;
    pricePaise: number;
    priceVaries: boolean;
    image: { url: string; alt: string } | null;
  }[];
};
