import { z } from "zod";
import { AGE_GROUP_KEYS, PRODUCT_SORTS, type AgeGroup } from "./constants";

export { AGE_GROUPS, AGE_GROUP_KEYS, PRODUCT_SORTS, type AgeGroup } from "./constants";

/**
 * Query schema for GET /api/products. Prices are in paise, matching the response.
 * Shared with the UI so links and filters build the same parameters the API accepts.
 */

export const MAX_PAGE_SIZE = 48;
export const MAX_PAGE = 200;

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a valid slug.");

const paise = z.coerce.number().int("Must be a whole number of paise.").min(0).max(100_000_000);

export const productListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(100).optional(),
    category: slug.optional(),
    /** One or more brand slugs, comma-separated: `brand=playorbit,cuddlecraft`. */
    brand: z
      .string()
      .transform((value) => [...new Set(value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))])
      .pipe(z.array(slug).max(10, "At most 10 brands."))
      .optional(),
    minPrice: paise.optional(),
    maxPrice: paise.optional(),
    /** Child's age in years: products whose age range includes it. */
    age: z.coerce.number().int().min(0).max(18).optional(),
    /** Age band, e.g. `ageGroup=3-5`: toys whose age range overlaps it. */
    ageGroup: z.enum(AGE_GROUP_KEYS as [AgeGroup, ...AgeGroup[]]).optional(),
    inStock: z.stringbool().optional(),
    sort: z.enum(PRODUCT_SORTS).optional(),
    page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(24),
  })
  .refine((v) => v.minPrice === undefined || v.maxPrice === undefined || v.minPrice <= v.maxPrice, {
    path: ["maxPrice"],
    message: "Must be greater than or equal to minPrice.",
  });

export type ProductListQuery = z.infer<typeof productListQuerySchema>;
