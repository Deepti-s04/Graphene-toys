import { z } from "zod";

export const REVIEW_PAGE_SIZE = 5;
export const REVIEW_SORTS = ["top", "recent"] as const;
export type ReviewSort = (typeof REVIEW_SORTS)[number];

export const reviewInputSchema = z.object({
  rating: z.number().int().min(1, "Choose a star rating.").max(5),
  title: z
    .string()
    .trim()
    .max(100, "Keep the headline under 100 characters.")
    .optional()
    .transform((value) => value || undefined),
  body: z
    .string()
    .trim()
    .min(10, "Tell other parents a little more (at least 10 characters).")
    .max(2000, "Keep the review under 2,000 characters."),
});
export type ReviewInput = z.input<typeof reviewInputSchema>;

export const reviewListSchema = z.object({
  rating: z.number().int().min(1).max(5).nullable().default(null),
  sort: z.enum(REVIEW_SORTS).default("top"),
  page: z.number().int().min(1).max(100).default(1),
});
export type ReviewListQuery = z.infer<typeof reviewListSchema>;
