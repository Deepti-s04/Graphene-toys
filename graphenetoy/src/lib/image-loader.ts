"use client";

// next/image loader for the whole site. Cloudinary photos are resized and re-encoded by
// Cloudinary's CDN (f_auto picks AVIF/WebP, q_auto picks quality), so our server does no
// image work. Anything else (the few photos still under /public) is served as it is.

type LoaderArgs = { src: string; width: number };

const CLOUDINARY_UPLOAD = "https://res.cloudinary.com/";

export default function imageLoader({ src, width }: LoaderArgs): string {
  if (!src.startsWith(CLOUDINARY_UPLOAD)) return src;
  const marker = "/image/upload/";
  const at = src.indexOf(marker);
  if (at === -1) return src;
  return `${src.slice(0, at + marker.length)}f_auto,q_auto,c_limit,w_${width}/${src.slice(at + marker.length)}`;
}
