import { z } from "zod";
import { getProductBySlug } from "@/modules/catalog/service";
import { handle, ok } from "@/server/api/respond";
import { parseOrThrow, slugSchema } from "@/server/api/validate";
import { clientIp, enforceRateLimit } from "@/server/rate-limit";

/**
 * GET /api/products/[slug]: product detail, variants, options and live availability.
 * Public. 404 for unknown, draft or archived products.
 */
export const GET = handle<{ slug: string }>(async (request, { params }) => {
  await enforceRateLimit("catalog.read", clientIp(request));
  const { slug } = parseOrThrow(z.object({ slug: slugSchema }), await params);
  return ok(await getProductBySlug(slug));
});
