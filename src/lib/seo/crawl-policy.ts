import { STOREFRONT_PATHS } from "@/lib/seo/storefront-paths";

/**
 * robots.txt prefixes when indexing is on.
 * Google treats Disallow as a path prefix; list the public Persian URL and the
 * English App Router path (301 to Persian).
 */
export const PRIVATE_PATH_PREFIXES = [
  "/admin",
  "/api",
  "/status",
  "/cart",
  "/checkout",
  "/dashboard",
  "/login",
  "/register",
  "/wishlist",
  "/compare",
  "/recently-viewed",
  "/track",
  "/search",
  "/tag",
  "/blog/tag",
  STOREFRONT_PATHS.cart,
  STOREFRONT_PATHS.checkout,
  STOREFRONT_PATHS.dashboard,
  STOREFRONT_PATHS.login,
  STOREFRONT_PATHS.register,
  STOREFRONT_PATHS.wishlist,
  STOREFRONT_PATHS.compare,
  STOREFRONT_PATHS.recentlyViewed,
  STOREFRONT_PATHS.track,
  "/پیگیری",
  STOREFRONT_PATHS.search,
  STOREFRONT_PATHS.tag,
  `${STOREFRONT_PATHS.blog}/tag`,
] as const;

/** Public URLs listed even when the catalog query is empty. */
export const SITEMAP_STATIC_PATHS = [
  "/",
  STOREFRONT_PATHS.products,
  STOREFRONT_PATHS.categories,
  STOREFRONT_PATHS.brands,
  STOREFRONT_PATHS.blog,
  STOREFRONT_PATHS.about,
  STOREFRONT_PATHS.contact,
  STOREFRONT_PATHS.faq,
  STOREFRONT_PATHS.shipping,
  STOREFRONT_PATHS.returns,
  STOREFRONT_PATHS.privacy,
  STOREFRONT_PATHS.terms,
  STOREFRONT_PATHS.sizeGuide,
  STOREFRONT_PATHS.warranty,
] as const;

function normalizePath(pathname: string): string {
  let p = pathname || "/";
  try {
    p = decodeURIComponent(p);
  } catch {
    /* keep */
  }
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p;
}

export function isPrivateStorefrontPath(pathname: string): boolean {
  const path = normalizePath(pathname);
  const lower = path.toLowerCase();
  return PRIVATE_PATH_PREFIXES.some((prefix) => {
    const pre = prefix.toLowerCase();
    return lower === pre || lower.startsWith(`${pre}/`);
  });
}

const RESERVED_ROOT_SLUGS = new Set(
  Object.values(STOREFRONT_PATHS)
    .map((p) => p.replace(/^\//, ""))
    .filter(Boolean),
);

export type SitemapCategory = {
  id: string;
  parent_id: string | null;
  slug: string | null;
  is_active?: boolean | null;
  robots_index?: boolean | null;
};

/**
 * Categories the storefront can rank: active, indexable, and not an empty
 * branch. A category counts when it or a descendant has a published product
 * (the category PLP includes direct child products). Inactive categories are
 * omitted; the nav and category index only list is_active rows.
 */
export function indexableCategories<T extends SitemapCategory>(
  categories: T[],
  publishedProductCategoryIds: Iterable<string>,
): T[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const eligible = categories.filter((c) => {
    if (c.is_active === false) return false;
    if (c.robots_index === false) return false;
    const slug = (c.slug || "").trim();
    if (!slug) return false;
    if (RESERVED_ROOT_SLUGS.has(slug)) return false;
    if (isPrivateStorefrontPath(`/${slug}`)) return false;
    return true;
  });
  const eligibleIds = new Set(eligible.map((c) => c.id));
  const keep = new Set<string>();
  for (const start of publishedProductCategoryIds) {
    let cur: string | null = start;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      if (eligibleIds.has(cur)) keep.add(cur);
      cur = byId.get(cur)?.parent_id ?? null;
    }
  }
  return eligible.filter((c) => keep.has(c.id));
}

export function indexableSlug(
  slug: string | null | undefined,
  robotsIndex?: boolean | null,
): string | null {
  const s = String(slug || "").trim();
  if (!s || robotsIndex === false) return null;
  return s;
}
