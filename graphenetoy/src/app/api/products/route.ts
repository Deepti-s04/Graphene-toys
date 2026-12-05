import { listProducts } from "@/modules/catalog/service";
import { productListQuerySchema } from "@/modules/catalog/schemas";
import { handle, ok } from "@/server/api/respond";
import { parseQuery } from "@/server/api/validate";
import { clientIp, enforceRateLimit } from "@/server/rate-limit";

/**
 * GET /api/products: paginated catalogue with search, filters and sorting (RFC §8, §6.3).
 * Public. Live prices and stock, never cached. See `ProductListQuery` for parameters.
 */
export const GET = handle(async (request) => {
  await enforceRateLimit("catalog.search", clientIp(request));
  const query = parseQuery(productListQuerySchema, request.url);
  return ok(await listProducts(query));
});
