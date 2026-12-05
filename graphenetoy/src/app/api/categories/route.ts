import { getCategoryTree } from "@/modules/catalog/service";
import { CACHE, handle, ok } from "@/server/api/respond";
import { clientIp, enforceRateLimit } from "@/server/rate-limit";

/** GET /api/categories: active category tree with product counts. Public. */
export const GET = handle(async (request) => {
  await enforceRateLimit("catalog.read", clientIp(request));
  return ok({ items: await getCategoryTree() }, { cache: CACHE.publicShort });
});
