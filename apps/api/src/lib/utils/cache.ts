import type { NextApiResponse } from "next";

/**
 * Caches a public response at Vercel's CDN only. Browsers always revalidate,
 * so admin changes (e.g. Site Settings) are never masked by a local cache.
 */
export const setCdnCacheHeaders = (
  res: NextApiResponse,
  {
    maxAgeSeconds,
    staleWhileRevalidateSeconds,
  }: { maxAgeSeconds: number; staleWhileRevalidateSeconds: number },
) => {
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.setHeader(
    "Vercel-CDN-Cache-Control",
    `max-age=${maxAgeSeconds}, stale-while-revalidate=${staleWhileRevalidateSeconds}`,
  );
};
