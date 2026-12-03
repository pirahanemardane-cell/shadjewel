import {
  blogPath,
  brandPath,
  productPath,
  STOREFRONT_PATHS,
} from "@/lib/seo/storefront-paths";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://shadjewel.ir").replace(/\/$/, "");

export function organizationSchema() {
 return {
 "@context": "https://schema.org",
 "@type": "Organization",
 "@id": `${SITE}/#organization`,
 name: "اکسسوری شاد",
 url: SITE,
 logo: {
 "@type": "ImageObject",
 url: `${SITE}/brand/logo-light-transparent.png`,
 },
 sameAs: [] as string[],
 };
}

export function websiteSchema() {
 return {
 "@context": "https://schema.org",
 "@type": "WebSite",
 "@id": `${SITE}/#website`,
 url: SITE,
 name: "اکسسوری شاد",
 inLanguage: "fa-IR",
 publisher: { "@id": `${SITE}/#organization` },
 potentialAction: {
 "@type": "SearchAction",
 target: {
 "@type": "EntryPoint",
 urlTemplate: `${SITE}${STOREFRONT_PATHS.products}?q={search_term_string}`,
 },
 "query-input": "required name=search_term_string",
 },
 };
}

export type BreadcrumbItem = { name: string; url: string };

export function breadcrumbSchema(items: BreadcrumbItem[]) {
 return {
 "@context": "https://schema.org",
 "@type": "BreadcrumbList",
 itemListElement: items.map((it, i) => ({
 "@type": "ListItem",
 position: i + 1,
 name: it.name,
 item: it.url.startsWith("http") ? it.url : `${SITE}${it.url.startsWith("/") ? "" : "/"}${it.url}`,
 })),
 };
}

export type ProductSchemaSpecRow = {
 label: string;
 value: string;
 kind?: string;
 weightGrams?: number;
};

type SpecJsonLd = {
 additionalProperty?: { "@type": "PropertyValue"; name: string; value: string }[];
 color?: string;
 material?: string;
 weight?: { "@type": "QuantitativeValue"; value: number; unitText: "گرم" };
};

function specRowJsonLd(rows?: ProductSchemaSpecRow[]): SpecJsonLd {
 const filled = (rows ?? []).filter((row) => row.label.trim() && row.value.trim());
 if (!filled.length) return {};
 const color = filled.find((row) => row.kind === "color")?.value;
 const materials = filled.filter((row) => row.kind === "material").map((row) => row.value);
 const weight = filled.find(
 (row) => row.kind === "weight" && typeof row.weightGrams === "number" && row.weightGrams > 0,
 );
 return {
 additionalProperty: filled.map((row) => ({
 "@type": "PropertyValue" as const,
 name: row.label,
 value: row.value,
 })),
 color,
 material: materials.length ? materials.join("، ") : undefined,
 weight:
 weight && typeof weight.weightGrams === "number"
 ? {
 "@type": "QuantitativeValue" as const,
 value: weight.weightGrams,
 unitText: "گرم" as const,
 }
 : undefined,
 };
}

export function productSchema(input: {
 name: string;
 slug: string;
 description?: string | null;
 images?: string[];
 sku?: string | null;
 brandName?: string | null;
 price?: number | null;
 currency?: string;
 availability?: "InStock" | "OutOfStock" | "PreOrder";
 categoryName?: string | null;
 specRows?: ProductSchemaSpecRow[];
}) {
 const url = `${SITE}${productPath(input.slug)}`;
 const offers =
 input.price != null && Number.isFinite(input.price)
 ? {
 "@type": "Offer",
 url,
 priceCurrency: input.currency ?? "IRR",
 price: String(Math.round(input.price)),
 availability: `https://schema.org/${input.availability ?? "InStock"}`,
 itemCondition: "https://schema.org/NewCondition",
 }
 : undefined;

 return {
 "@context": "https://schema.org",
 "@type": "Product",
 name: input.name,
 description: input.description || undefined,
 image: input.images?.length ? input.images : undefined,
 sku: input.sku || undefined,
 brand: input.brandName
 ? { "@type": "Brand", name: input.brandName }
 : undefined,
 category: input.categoryName || undefined,
 url,
 offers,
 ...specRowJsonLd(input.specRows),
 };
}

export function articleSchema(input: {
 title: string;
 slug: string;
 description?: string | null;
 image?: string | null;
 datePublished?: string | null;
 dateModified?: string | null;
 authorName?: string;
}) {
 const url = `${SITE}${blogPath(input.slug)}`;
 return {
 "@context": "https://schema.org",
 "@type": "Article",
 headline: input.title,
 description: input.description || undefined,
 image: input.image || undefined,
 datePublished: input.datePublished || undefined,
 dateModified: input.dateModified || input.datePublished || undefined,
 author: {
 "@type": "Person",
 name: input.authorName || "اکسسوری شاد",
 },
 publisher: {
 "@type": "Organization",
 name: "اکسسوری شاد",
 logo: {
 "@type": "ImageObject",
 url: `${SITE}/brand/logo-light-transparent.png`,
 },
 },
 mainEntityOfPage: {
 "@type": "WebPage",
 "@id": url,
 },
 inLanguage: "fa-IR",
 };
}

export function collectionPageSchema(input: {
 name: string;
 description?: string | null;
 url: string;
}) {
 const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://shadjewel.ir").replace(/\/$/, "");
 const url = input.url.startsWith("http") ? input.url : `${SITE}${input.url.startsWith("/") ? "" : "/"}${input.url}`;
 return {
 "@context": "https://schema.org",
 "@type": "CollectionPage",
 name: input.name,
 description: input.description || undefined,
 url,
 isPartOf: { "@id": `${SITE}/#website` },
 };
}

export function brandPageSchema(input: {
 name: string;
 description?: string | null;
 slug: string;
 logo?: string | null;
}) {
 const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://shadjewel.ir").replace(/\/$/, "");
 return {
 "@context": "https://schema.org",
 "@type": "Brand",
 name: input.name,
 description: input.description || undefined,
 url: `${SITE}${brandPath(input.slug)}`,
 logo: input.logo || undefined,
 };
}

export function faqPageSchema(items: { q: string; a: string }[]) {
 return {
 "@context": "https://schema.org",
 "@type": "FAQPage",
 mainEntity: items.map((item) => ({
 "@type": "Question",
 name: item.q,
 acceptedAnswer: {
 "@type": "Answer",
 text: item.a,
 },
 })),
 };
}
