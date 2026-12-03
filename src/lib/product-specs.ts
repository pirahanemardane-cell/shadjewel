import { createPublicClient } from "@/lib/supabase/public";
import { toPersianDigits } from "@/lib/numbers";

/** Slugs that stay off the spec table. Size and color come from variants; hypoallergenic from the product flag. */
const HIDE_SLUGS = new Set([
  "size",
  "color",
  "colour",
  "سایز",
  "رنگ",
  "hypoallergenic",
]);

const HIDE_LABELS = new Set(["سایز", "رنگ", "ضد حساسیت"]);

export type ProductSpecKind =
  | "category"
  | "material"
  | "size"
  | "weight"
  | "color"
  | "hypoallergenic"
  | "attribute";

export type ProductSpecRow = {
  label: string;
  value: string;
  kind: ProductSpecKind;
  /** Set only when every contributing variant shares one positive weight. */
  weightGrams?: number;
};

export type ProductSpecAttribute = {
  label?: string | null;
  value?: string | null;
  slug?: string | null;
  sort?: number | null;
};

export type ProductSpecVariant = {
  size?: string | null;
  weightGrams?: number | null;
  weight_grams?: number | null;
  colorName?: string | null;
  color_name?: string | null;
  isActive?: boolean | null;
  is_active?: boolean | null;
};

type SortedAttr = { label: string; value: string; sort: number };

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isMaterialAttribute(slug: string, label: string): boolean {
  const s = slug.trim().toLowerCase();
  if (s === "material" || s === "material-type" || s.endsWith("-material")) return true;
  const n = label.trim();
  return n === "جنس" || n === "متریال" || n.includes("جنس") || n.includes("متریال");
}

function uniqueJoined(values: string[]): string {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const text = value.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out.join("، ");
}

function variantIsActive(variant: ProductSpecVariant): boolean {
  return variant.isActive !== false && variant.is_active !== false;
}

function weightOf(variant: ProductSpecVariant): number | null {
  const raw = variant.weightGrams ?? variant.weight_grams;
  if (raw == null || raw === ("" as never)) return null;
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

/** Display weight with the unit «گرم» only. Empty when the number is missing or not positive. */
export function formatWeightGrams(grams: number): string {
  if (!Number.isFinite(grams) || grams <= 0) return "";
  const rounded = Math.round(grams * 1000) / 1000;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : String(rounded).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
  return `${toPersianDigits(text)} گرم`;
}

function bySort(a: SortedAttr, b: SortedAttr): number {
  return a.sort - b.sort || a.label.localeCompare(b.label, "fa");
}

/**
 * Build PDP spec rows from data already stored on the product.
 * Empty values are omitted. Nothing is invented when a field is blank.
 */
export function buildProductSpecRows(input: {
  categoryName?: string | null;
  isHypoallergenic?: boolean | null;
  attributes?: ProductSpecAttribute[] | null;
  variants?: ProductSpecVariant[] | null;
}): ProductSpecRow[] {
  const material: SortedAttr[] = [];
  const rest: SortedAttr[] = [];

  for (const attr of input.attributes ?? []) {
    const slug = clean(attr.slug).toLowerCase();
    const label = clean(attr.label) || slug;
    const value = clean(attr.value);
    if (!label || !value) continue;
    if (HIDE_SLUGS.has(slug) || HIDE_LABELS.has(label)) continue;
    const sort = Number(attr.sort ?? 999);
    const row = { label, value, sort: Number.isFinite(sort) ? sort : 999 };
    (isMaterialAttribute(slug, label) ? material : rest).push(row);
  }
  material.sort(bySort);
  rest.sort(bySort);

  const active = (input.variants ?? []).filter(variantIsActive);
  const size = uniqueJoined(active.map((variant) => clean(variant.size)));
  const color = uniqueJoined(
    active.map((variant) => clean(variant.colorName ?? variant.color_name)),
  );
  const weights: number[] = [];
  for (const variant of active) {
    const weight = weightOf(variant);
    if (weight == null || weights.some((existing) => existing === weight)) continue;
    weights.push(weight);
  }
  const weightValue = weights.map(formatWeightGrams).filter(Boolean).join("، ");

  const rows: ProductSpecRow[] = [];
  const category = clean(input.categoryName);
  if (category) rows.push({ label: "دسته", value: category, kind: "category" });
  for (const row of material) {
    rows.push({ label: row.label, value: row.value, kind: "material" });
  }
  if (size) rows.push({ label: "اندازه / طول", value: size, kind: "size" });
  if (weightValue) {
    rows.push({
      label: "وزن",
      value: weightValue,
      kind: "weight",
      ...(weights.length === 1 ? { weightGrams: weights[0] } : {}),
    });
  }
  if (color) rows.push({ label: "رنگ", value: color, kind: "color" });
  if (input.isHypoallergenic === true) {
    rows.push({ label: "ضد حساسیت", value: "بله", kind: "hypoallergenic" });
  }
  for (const row of rest) {
    rows.push({ label: row.label, value: row.value, kind: "attribute" });
  }
  return rows;
}

function firstRelation<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function columnMissing(message: string): boolean {
  return (
    message.includes("42703") ||
    message.includes("does not exist") ||
    message.includes("is_hypoallergenic")
  );
}

export async function getProductSpecRows(productId: string): Promise<ProductSpecRow[]> {
  try {
    const supabase = createPublicClient();
    const [attrRes, productRes, variantRes] = await Promise.all([
      supabase
        .from("product_attribute_values")
        .select(
          `
          attribute_id,
          option_id,
          value_text,
          attributes:attribute_id ( name, slug, sort_order ),
          attribute_options:option_id ( value )
        `,
        )
        .eq("product_id", productId),
      supabase
        .from("products")
        .select("is_hypoallergenic, category:categories(name)")
        .eq("id", productId)
        .maybeSingle(),
      supabase
        .from("product_variants")
        .select("size, weight_grams, color_name, is_active")
        .eq("product_id", productId),
    ]);

    if (attrRes.error) {
      console.error("[getProductSpecRows]", productId, attrRes.error.message);
    }
    if (variantRes.error) {
      console.error("[getProductSpecRows]", productId, variantRes.error.message);
    }

    let categoryName: string | null = null;
    let isHypoallergenic = false;
    let productError = productRes.error;
    let productRow = productRes.data as
      | {
          is_hypoallergenic?: boolean | null;
          category?: { name?: string | null } | { name?: string | null }[] | null;
        }
      | null;

    if (productError && columnMissing(String(productError.message || ""))) {
      const retry = await supabase
        .from("products")
        .select("category:categories(name)")
        .eq("id", productId)
        .maybeSingle();
      productError = retry.error;
      productRow = retry.data
        ? { ...(retry.data as object), is_hypoallergenic: false }
        : null;
    }
    if (productError) {
      console.error("[getProductSpecRows]", productId, productError.message);
    } else if (productRow) {
      categoryName = firstRelation(productRow.category)?.name ?? null;
      isHypoallergenic = productRow.is_hypoallergenic === true;
    }

    const attributes: ProductSpecAttribute[] = [];
    for (const row of (attrRes.data ?? []) as Array<Record<string, unknown>>) {
      const attr = firstRelation(
        row.attributes as
          | { name?: string; slug?: string; sort_order?: number | null }
          | { name?: string; slug?: string; sort_order?: number | null }[]
          | null,
      );
      const opt = firstRelation(
        row.attribute_options as { value?: string } | { value?: string }[] | null,
      );
      attributes.push({
        label: attr?.name || attr?.slug || "",
        slug: attr?.slug || "",
        value: opt?.value || (typeof row.value_text === "string" ? row.value_text : ""),
        sort: attr?.sort_order ?? 999,
      });
    }

    return buildProductSpecRows({
      categoryName,
      isHypoallergenic,
      attributes: attrRes.error ? [] : attributes,
      variants: variantRes.error ? [] : (variantRes.data ?? []),
    });
  } catch (e) {
    console.error("[getProductSpecRows]", e);
    return [];
  }
}
