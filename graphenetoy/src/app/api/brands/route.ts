import { listBrands } from "@/modules/catalog/service";
import { CACHE, handle, ok } from "@/server/api/respond";
import { clientIp, enforceRateLimit } from "@/server/rate-limit";

/** GET /api/brands: active brands with product counts, for the brand filter. Public. */
export const GET = handle(async (request) => {
  await enforceRateLimit("catalog.read", clientIp(request));
  return ok({ items: await listBrands() }, { cache: CACHE.publicShort });
});
