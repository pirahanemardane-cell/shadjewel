import type { MetadataRoute } from "next";
import { PRIVATE_PATH_PREFIXES } from "@/lib/seo/crawl-policy";
import { isSiteIndexable, SITE_URL } from "@/lib/seo/indexing";

/**
 * Closed until NEXT_PUBLIC_ALLOW_INDEX=true.
 * When open: allow the storefront, disallow private routes, advertise the sitemap.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isSiteIndexable()) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
      host: SITE_URL,
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [...PRIVATE_PATH_PREFIXES],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
