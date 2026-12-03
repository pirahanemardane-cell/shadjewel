import type { MetadataRoute } from "next";
import { createServiceClient, hasServiceRoleKey } from "@/lib/supabase/service";
import {
  indexableCategories,
  indexableSlug,
  SITEMAP_STATIC_PATHS,
  type SitemapCategory,
} from "@/lib/seo/crawl-policy";
import { absolutePublicUrl, isSiteIndexable } from "@/lib/seo/indexing";
import {
  blogPath,
  brandPath,
  categoryPath,
  productPath,
  STOREFRONT_PATHS,
} from "@/lib/seo/storefront-paths";

export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

function staticEntry(path: string, now: Date): Entry {
  const home = path === "/";
  const products = path === STOREFRONT_PATHS.products;
  return {
    url: absolutePublicUrl(path),
    lastModified: now,
    changeFrequency: home ? "daily" : "weekly",
    priority: home ? 1 : products ? 0.9 : 0.6,
  };
}

function isMissingColumn(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const msg = String(error.message || "");
  return error.code === "42703" || msg.includes("42703") || msg.includes("does not exist");
}

/**
 * Public indexable URLs on the canonical host.
 * Empty until NEXT_PUBLIC_ALLOW_INDEX=true.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isSiteIndexable()) return [];

  const now = new Date();
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];

  const push = (entry: Entry) => {
    if (!entry.url || seen.has(entry.url)) return;
    seen.add(entry.url);
    entries.push(entry);
  };

  for (const path of SITEMAP_STATIC_PATHS) push(staticEntry(path, now));

  if (!hasServiceRoleKey()) return entries;

  try {
    const supabase = createServiceClient();
    const products = await loadProducts(supabase);
    const productCategoryIds: string[] = [];

    for (const p of products) {
      const slug = indexableSlug(p.slug, p.robots_index);
      if (!slug) continue;
      if (p.category_id) productCategoryIds.push(p.category_id);
      push({
        url: absolutePublicUrl(productPath(slug)),
        lastModified: p.updated_at ? new Date(p.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }

    const categories = await loadCategories(supabase);
    for (const c of indexableCategories(categories, productCategoryIds)) {
      const slug = c.slug?.trim();
      if (!slug) continue;
      push({
        url: absolutePublicUrl(categoryPath(slug)),
        lastModified: c.updated_at ? new Date(c.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }

    for (const b of await loadBrands(supabase)) {
      const slug = indexableSlug(b.slug, b.robots_index);
      if (!slug) continue;
      push({
        url: absolutePublicUrl(brandPath(slug)),
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }

    for (const post of await loadPosts(supabase)) {
      const slug = indexableSlug(post.slug, post.robots_index);
      if (!slug) continue;
      push({
        url: absolutePublicUrl(blogPath(slug)),
        lastModified: post.updated_at ? new Date(post.updated_at) : now,
        changeFrequency: "monthly",
        priority: 0.5,
      });
    }
  } catch (e) {
    console.error("[sitemap]", e);
  }

  return entries;
}

type ProductRow = {
  slug: string | null;
  updated_at: string | null;
  category_id: string | null;
  robots_index?: boolean | null;
};

type CategoryRow = SitemapCategory & { updated_at?: string | null };

type BrandRow = { slug: string | null; robots_index?: boolean | null };

type PostRow = {
  slug: string | null;
  updated_at: string | null;
  robots_index?: boolean | null;
};

const PAGE = 1000;

async function loadProducts(supabase: ReturnType<typeof createServiceClient>): Promise<ProductRow[]> {
  const full = await pageAll(async (from, to) => {
    const res = await supabase
      .from("products")
      .select("slug, updated_at, category_id, robots_index")
      .eq("status", "published")
      .is("deleted_at", null)
      .range(from, to);
    return res;
  });
  if (full.ok) return full.rows as ProductRow[];
  if (!isMissingColumn(full.error)) throw full.error;

  const slim = await pageAll(async (from, to) => {
    const res = await supabase
      .from("products")
      .select("slug, updated_at, category_id")
      .eq("status", "published")
      .is("deleted_at", null)
      .range(from, to);
    return res;
  });
  if (!slim.ok) throw slim.error;
  return slim.rows as ProductRow[];
}

async function loadCategories(
  supabase: ReturnType<typeof createServiceClient>,
): Promise<CategoryRow[]> {
  const full = await pageAll(async (from, to) => {
    const res = await supabase
      .from("categories")
      .select("id, parent_id, slug, updated_at, is_active, robots_index")
      .eq("is_active", true)
      .range(from, to);
    return res;
  });
  if (full.ok) return full.rows as CategoryRow[];
  if (!isMissingColumn(full.error)) throw full.error;

  const slim = await pageAll(async (from, to) => {
    const res = await supabase
      .from("categories")
      .select("id, parent_id, slug, is_active")
      .eq("is_active", true)
      .range(from, to);
    return res;
  });
  if (!slim.ok) throw slim.error;
  return slim.rows as CategoryRow[];
}

async function loadBrands(supabase: ReturnType<typeof createServiceClient>): Promise<BrandRow[]> {
  const full = await pageAll(async (from, to) => {
    const res = await supabase
      .from("brands")
      .select("slug, robots_index")
      .eq("is_active", true)
      .range(from, to);
    return res;
  });
  if (full.ok) return full.rows as BrandRow[];
  if (!isMissingColumn(full.error)) throw full.error;

  const slim = await pageAll(async (from, to) => {
    const res = await supabase
      .from("brands")
      .select("slug")
      .eq("is_active", true)
      .range(from, to);
    return res;
  });
  if (!slim.ok) throw slim.error;
  return slim.rows as BrandRow[];
}

async function loadPosts(supabase: ReturnType<typeof createServiceClient>): Promise<PostRow[]> {
  try {
    const full = await pageAll(async (from, to) => {
      const res = await supabase
        .from("blog_posts")
        .select("slug, updated_at, robots_index")
        .eq("status", "published")
        .range(from, to);
      return res;
    });
    if (full.ok) return full.rows as PostRow[];
    if (!isMissingColumn(full.error)) return [];
    const slim = await pageAll(async (from, to) => {
      const res = await supabase
        .from("blog_posts")
        .select("slug, updated_at")
        .eq("status", "published")
        .range(from, to);
      return res;
    });
    if (!slim.ok) return [];
    return slim.rows as PostRow[];
  } catch {
    return [];
  }
}

async function pageAll(
  run: (
    from: number,
    to: number,
  ) => Promise<{ data: unknown[] | null; error: { message?: string; code?: string } | null }>,
): Promise<
  | { ok: true; rows: unknown[] }
  | { ok: false; error: { message?: string; code?: string } | null }
> {
  const rows: unknown[] = [];
  for (let from = 0; from < 20000; from += PAGE) {
    const { data, error } = await run(from, from + PAGE - 1);
    if (error) return { ok: false, error };
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }
  return { ok: true, rows };
}
