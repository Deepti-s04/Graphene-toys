import { z } from "zod";

// Product form input (admin). Prices arrive as rupees typed by a person ("499" or "499.50")
// and become integer paise on the server (money is never a float, RFC §6.5).

const rupees = z
  .string()
  .trim()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter an amount like 499 or 499.50.")
  .transform((v) => Math.round(Number(v) * 100))
  .refine((paise) => paise > 0, "A price must be above ₹0.");

const lines = (max: number, each = 200) => z.array(z.string().trim().min(1).max(each)).max(max);

export const productInputSchema = z
  .object({
    id: z.string().max(64).optional(),
    name: z.string().trim().min(2, "Give the toy a name.").max(160),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .max(120)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes.")
      .or(z.literal("")),
    shortDescription: z.string().trim().max(240).optional().default(""),
    /** Amazon India listing id: 10 letters or digits. Empty = no listing (the button searches by name). */
    amazonAsin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{10}$/, "An ASIN is 10 letters or digits, like B0CSP3FLHN.")
      .or(z.literal(""))
      .optional()
      .default(""),
    description: z.string().trim().min(10, "Add a description (at least 10 characters).").max(5000),
    categoryId: z.string().min(1, "Choose a category.").max(64),
    brandId: z.string().max(64).optional().default(""),
    ageMin: z.coerce.number().int().min(0).max(18).nullable().optional(),
    ageMax: z.coerce.number().int().min(0).max(18).nullable().optional(),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
    highlights: lines(12),
    playSteps: lines(8, 300),
    boxContents: lines(20),
    safetyNotes: lines(12, 300),
    specifications: z.array(z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(200) })).max(20),
    variants: z
      .array(
        z.object({
          id: z.string().max(64).optional(),
          sku: z.string().trim().min(2, "SKU is required.").max(60),
          name: z.string().trim().max(80).optional().default(""),
          mrp: rupees,
          price: rupees,
          isActive: z.boolean(),
          /** Opening stock; only used when the variant is first created. */
          stock: z.coerce.number().int().min(0).max(100_000).optional().default(0),
        }),
      )
      .min(1, "Add at least one variant (price and SKU).")
      .max(30),
    images: z
      .array(
        z.object({
          id: z.string().max(64).optional(),
          url: z.string().trim().max(500).regex(/^(\/[^/]|https:\/\/)/, "Use an https:// link or a /path."),
          alt: z.string().trim().max(160).optional().default(""),
          /** Set for photos uploaded to Cloudinary; lets us delete them later. */
          publicId: z.string().trim().max(200).regex(/^[A-Za-z0-9/_-]+$/).optional(),
          width: z.number().int().min(1).max(20000).optional(),
          height: z.number().int().min(1).max(20000).optional(),
        }),
      )
      .max(12),
  })
  .superRefine((v, ctx) => {
    if (v.ageMin != null && v.ageMax != null && v.ageMin > v.ageMax) {
      ctx.addIssue({ code: "custom", path: ["ageMax"], message: "Max age must be at least the min age." });
    }
    v.variants.forEach((variant, i) => {
      if (variant.price > variant.mrp) {
        ctx.addIssue({ code: "custom", path: ["variants", i, "price"], message: "Selling price can't be above the MRP." });
      }
    });
    const skus = new Set<string>();
    v.variants.forEach((variant, i) => {
      const key = variant.sku.toLowerCase();
      if (skus.has(key)) ctx.addIssue({ code: "custom", path: ["variants", i, "sku"], message: "SKUs must be different." });
      skus.add(key);
    });
    if (v.status === "PUBLISHED" && !v.variants.some((variant) => variant.isActive)) {
      ctx.addIssue({ code: "custom", path: ["status"], message: "A published toy needs at least one active variant." });
    }
  });

export type ProductInput = z.infer<typeof productInputSchema>;
