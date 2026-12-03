import type { Metadata } from "next";

/**
 * Production switch for Google indexing.
 *
 * Set NEXT_PUBLIC_ALLOW_INDEX=true on Vercel Production, then redeploy.
 * The value is inlined at build time. robots.txt, sitemap.xml, and page
 * meta robots all read isSiteIndexable().
 *
 * site_settings.seo.allow_index is not consulted.
 */
export function isSiteIndexable(): boolean {
  const v = (process.env.NEXT_PUBLIC_ALLOW_INDEX || "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://shadjewel.ir"
).replace(/\/$/, "");

type Robots = NonNullable<Metadata["robots"]>;

/** Public pages: index only when the site switch and the page flag both allow it. */
export function indexRobots(
  pageIndex = true,
  pageFollow = true,
): Robots {
  const site = isSiteIndexable();
  const index = site && pageIndex;
  const follow = site && pageFollow;
  return {
    index,
    follow,
    googleBot: index
      ? { index: true, follow }
      : { index: false, follow, noimageindex: true },
  };
}

/** Admin, cart, checkout, account, and other non-public pages. Always noindex. */
export function privateRobots(): Robots {
  return {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false, noimageindex: true },
  };
}

export const privatePageMetadata: Metadata = {
  robots: privateRobots(),
};

/**
 * Absolute URL on the canonical host. Percent-encodes non-ASCII (Persian) once.
 */
export function absolutePublicUrl(path: string): string {
  if (!path || path === "/") return SITE_URL;
  let decoded = path.startsWith("/") ? path : `/${path}`;
  try {
    decoded = decodeURI(decoded);
  } catch {
    /* keep the original path */
  }
  if (decoded.length > 1 && decoded.endsWith("/")) decoded = decoded.slice(0, -1);
  return encodeURI(`${SITE_URL}${decoded}`);
}
