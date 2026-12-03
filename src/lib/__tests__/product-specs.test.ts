import { describe, expect, it } from "vitest";
import { buildProductSpecRows, formatWeightGrams } from "@/lib/product-specs";
import { productSchema } from "@/lib/seo/schema";

const fantaLike = {
  categoryName: "گوشواره",
  isHypoallergenic: false,
  attributes: [
    {
      label: "جنس / متریال",
      slug: "material",
      value: "میلپوکس با روکش رزین",
      sort: 10,
    },
  ],
  variants: [
    {
      size: "۶ سانت",
      weight_grams: 7,
      color_name: "نارنجی",
      is_active: true,
    },
  ],
};

describe("buildProductSpecRows", () => {
  it("shows category, material, size, weight, and color from stored fields", () => {
    expect(buildProductSpecRows(fantaLike).map(({ label, value }) => ({ label, value }))).toEqual([
      { label: "دسته", value: "گوشواره" },
      { label: "جنس / متریال", value: "میلپوکس با روکش رزین" },
      { label: "اندازه / طول", value: "۶ سانت" },
      { label: "وزن", value: "۷ گرم" },
      { label: "رنگ", value: "نارنجی" },
    ]);
  });

  it("omits empty values and does not invent rows", () => {
    const rows = buildProductSpecRows({
      categoryName: "  ",
      isHypoallergenic: false,
      attributes: [
        { label: "جنس / متریال", slug: "material", value: "   ", sort: 10 },
        { label: "فلز", slug: "metal", value: "", sort: 20 },
        { label: "سبک", slug: "style", value: "مینیمال", sort: 30 },
      ],
      variants: [
        { size: "", weight_grams: null, color_name: "  ", is_active: true },
        { size: null, weight_grams: 0, color_name: null, is_active: true },
      ],
    });

    expect(rows).toEqual([{ label: "سبک", value: "مینیمال", kind: "attribute" }]);
    expect(rows.map((row) => row.label)).not.toContain("فلز");
    expect(rows.map((row) => row.label)).not.toContain("وزن");
    expect(rows.map((row) => row.label)).not.toContain("رنگ");
    expect(rows.map((row) => row.label)).not.toContain("ضد حساسیت");
    expect(JSON.stringify(rows)).not.toContain("هرکدام");
  });

  it("hides hypoallergenic when false and shows it only when the flag is true", () => {
    const hidden = buildProductSpecRows({
      ...fantaLike,
      isHypoallergenic: false,
      attributes: [
        ...fantaLike.attributes,
        { label: "ضد حساسیت", slug: "hypoallergenic", value: "بله", sort: 70 },
      ],
    });
    expect(hidden.map((row) => row.label)).not.toContain("ضد حساسیت");

    const shown = buildProductSpecRows({ ...fantaLike, isHypoallergenic: true });
    expect(shown.find((row) => row.label === "ضد حساسیت")).toEqual({
      label: "ضد حساسیت",
      value: "بله",
      kind: "hypoallergenic",
    });
  });

  it("keeps variant size and color, skips those EAV rows, and lists other attributes after", () => {
    const rows = buildProductSpecRows({
      categoryName: "گوشواره",
      isHypoallergenic: false,
      attributes: [
        { label: "رنگ", slug: "color", value: "نباید بیاید", sort: 1 },
        { label: "سایز", slug: "size", value: "نباید بیاید", sort: 2 },
        { label: "جنس / متریال", slug: "material", value: "استیل", sort: 10 },
        { label: "سبک", slug: "style", value: "روزمره", sort: 60 },
      ],
      variants: [
        { size: "۶ سانت", weight_grams: 7, color_name: "نارنجی", is_active: true },
        { size: "۶ سانت", weight_grams: 7, color_name: "نارنجی", is_active: false },
        { size: "۸ سانت", weight_grams: 9, color_name: "سفید", is_active: true },
      ],
    });

    expect(rows.map((row) => row.label)).toEqual([
      "دسته",
      "جنس / متریال",
      "اندازه / طول",
      "وزن",
      "رنگ",
      "سبک",
    ]);
    expect(rows.find((row) => row.kind === "size")?.value).toBe("۶ سانت، ۸ سانت");
    expect(rows.find((row) => row.kind === "weight")?.value).toBe("۷ گرم، ۹ گرم");
    expect(rows.find((row) => row.kind === "weight")?.weightGrams).toBeUndefined();
    expect(rows.find((row) => row.kind === "color")?.value).toBe("نارنجی، سفید");
    expect(JSON.stringify(rows)).not.toContain("نباید بیاید");
  });

  it("formats a single weight in grams without a per-piece qualifier", () => {
    expect(formatWeightGrams(7)).toBe("۷ گرم");
    expect(formatWeightGrams(7.5)).toBe("۷.۵ گرم");
    expect(formatWeightGrams(0)).toBe("");
    expect(formatWeightGrams(Number.NaN)).toBe("");
    const row = buildProductSpecRows({
      variants: [{ weight_grams: 7, is_active: true }],
    })[0];
    expect(row).toMatchObject({ label: "وزن", value: "۷ گرم", weightGrams: 7 });
    expect(row?.value.includes("هرکدام")).toBe(false);
  });
});

describe("productSchema spec rows", () => {
  it("adds additionalProperty, color, material, and weight without changing IRR", () => {
    const specRows = buildProductSpecRows(fantaLike);
    const schema = productSchema({
      name: "فانتا",
      slug: "فانتا",
      price: 1000,
      currency: "IRR",
      categoryName: "گوشواره",
      specRows,
    });

    expect(schema.offers).toMatchObject({ priceCurrency: "IRR" });
    expect(schema.color).toBe("نارنجی");
    expect(schema.material).toBe("میلپوکس با روکش رزین");
    expect(schema.weight).toEqual({
      "@type": "QuantitativeValue",
      value: 7,
      unitText: "گرم",
    });
    expect(schema.additionalProperty).toEqual(
      specRows.map((row) => ({
        "@type": "PropertyValue",
        name: row.label,
        value: row.value,
      })),
    );
    expect(schema.category).toBe("گوشواره");
  });
});
