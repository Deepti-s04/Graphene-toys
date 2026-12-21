/**
 * A photo's Cloudinary id is only trusted when it matches the photo's own URL and sits in our product
 * folder. The id comes from the browser, and removing a photo deletes whatever id is stored, so an id
 * that merely sat next to a Cloudinary URL could point at another file in the account.
 */
const OUR_FOLDER = "graphene-toys/products/";

/** The id to store for this photo, or null if the claim doesn't check out. */
export function trustedCloudinaryPublicId(url: string, claimed: string | null | undefined): string | null {
  if (!claimed || !claimed.startsWith(OUR_FOLDER) || !/^[A-Za-z0-9/_-]+$/.test(claimed) || claimed.includes("//") || claimed.includes("..")) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "res.cloudinary.com") return null;
  // .../image/upload/[transformations/][v123/]<public id>[.ext]
  const marker = "/upload/";
  const at = parsed.pathname.indexOf(marker);
  if (at < 0) return null;
  const tail = decodeURIComponent(parsed.pathname.slice(at + marker.length));
  const withoutExt = tail.replace(/\.[A-Za-z0-9]+$/, "");
  return withoutExt === claimed || withoutExt.endsWith(`/${claimed}`) ? claimed : null;
}
