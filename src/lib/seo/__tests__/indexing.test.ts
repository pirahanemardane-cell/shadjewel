import { afterEach, describe, expect, it } from "vitest";
import { indexableCategories, isPrivateStorefrontPath, SITEMAP_STATIC_PATHS } from "@/lib/seo/crawl-policy";
import {
  absolutePublicUrl,
  indexRobots,
  isSiteIndexable,
  privateRobots,
} from "@/lib/seo/indexing";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

const prevIndex = process.env.NEXT_PUBLIC_ALLOW_INDEX;
const prevSite = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (prevIndex === undefined) delete process.env.NEXT_PUBLIC_ALLOW_INDEX;
  else process.env.NEXT_PUBLIC_ALLOW_INDEX = prevIndex;
  if (prevSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = prevSite;
});

describe("isSiteIndexable", () => {
  it("stays closed unless the env switch is explicitly on", () => {
    delete process.env.NEXT_PUBLIC_ALLOW_INDEX;
    expect(isSiteIndexable()).toBe(false);
    process.env.NEXT_PUBLIC_ALLOW_INDEX = "false";
    expect(isSiteIndexable()).toBe(false);
    process.env.NEXT_PUBLIC_ALLOW_INDEX = "true";
    expect(isSiteIndexable()).toBe(true);
    process.env.NEXT_PUBLIC_ALLOW_INDEX = " YES ";
    expect(isSiteIndexable()).toBe(true);
  });
});

describe("absolutePublicUrl", () => {
  it("percent-encodes Persian slugs on the apex host", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://shadjewel.ir";
    const url = absolutePublicUrl("/محصولات/آبستره-ستاره");
    expect([...url].every((ch) => ch.charCodeAt(0) <= 255)).toBe(true);
    expect(decodeURI(url)).toBe("https://shadjewel.ir/محصولات/آبستره-ستاره");
    expect(absolutePublicUrl("/")).toBe("https://shadjewel.ir");
    expect(absolutePublicUrl(encodeURI("/گوشواره"))).toBe(encodeURI("https://shadjewel.ir/گوشواره"));
  });
});

describe("robots directives", () => {
  it("indexes public pages only when the switch is on", () => {
    process.env.NEXT_PUBLIC_ALLOW_INDEX = "true";
    expect(indexRobots()).toMatchObject({ index: true, follow: true });
    expect(indexRobots(false, true)).toMatchObject({ index: false, follow: true });
    process.env.NEXT_PUBLIC_ALLOW_INDEX = "";
    expect(indexRobots(true, true)).toMatchObject({ index: false, follow: false });
    expect(privateRobots()).toMatchObject({
      index: false,
      follow: false,
      googleBot: { index: false, follow: false, noimageindex: true },
    });
  });
});

describe("robots.txt", () => {
  it("disallows the whole site when indexing is off", () => {
    delete process.env.NEXT_PUBLIC_ALLOW_INDEX;
    const result = robots();
    expect(result.rules).toEqual([{ userAgent: "*", disallow: "/" }]);
    expect(result.sitemap).toBeUndefined();
    expect(result.host).toBe("https://shadjewel.ir");
  });

  it("allows the storefront and points at the sitemap when indexing is on", () => {
    process.env.NEXT_PUBLIC_ALLOW_INDEX = "true";
    process.env.NEXT_PUBLIC_SITE_URL = "https://shadjewel.ir";
    const result = robots();
    const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    const disallow = Array.isArray(rule?.disallow) ? rule.disallow : [rule?.disallow];
    expect(rule?.allow).toBe("/");
    expect(disallow).not.toContain("/");
    expect(disallow).toEqual(
      expect.arrayContaining([
        "/admin",
        "/api",
        "/cart",
        "/checkout",
        "/dashboard",
        "/login",
        "/سبد-خرید",
        "/تسویه-حساب",
        "/داشبورد",
        "/ورود",
        "/ثبت-نام",
        "/جستجو",
      ]),
    );
    expect(result.sitemap).toBe("https://shadjewel.ir/sitemap.xml");
  });
});

describe("sitemap policy", () => {
  it("keeps private routes out of the static list", () => {
    for (const path of SITEMAP_STATIC_PATHS) {
      expect(isPrivateStorefrontPath(path)).toBe(false);
    }
    expect(isPrivateStorefrontPath("/سبد-خرید")).toBe(true);
    expect(isPrivateStorefrontPath("/داشبورد/orders")).toBe(true);
    expect(isPrivateStorefrontPath("/admin/seo")).toBe(true);
    expect(isPrivateStorefrontPath("/گوشواره")).toBe(false);
  });

  it("lists categories that have published products and skips empty or inactive ones", () => {
    const cats = [
      { id: "ear", parent_id: null, slug: "گوشواره", is_active: true, robots_index: true },
      { id: "ring", parent_id: null, slug: "انگشتر", is_active: false, robots_index: true },
      { id: "empty", parent_id: null, slug: "ست", is_active: true, robots_index: true },
      { id: "parent", parent_id: null, slug: "اکسسوری", is_active: true, robots_index: true },
      { id: "child", parent_id: "parent", slug: "دستبند", is_active: true, robots_index: true },
      { id: "hidden", parent_id: null, slug: "مخفی", is_active: true, robots_index: false },
      { id: "cart", parent_id: null, slug: "سبد-خرید", is_active: true, robots_index: true },
    ];
    const slugs = indexableCategories(cats, ["ear", "child"]).map((c) => c.slug);
    expect(slugs).toEqual(["گوشواره", "اکسسوری", "دستبند"]);
  });

  it("returns an empty urlset when indexing is off and public urls when it is on", async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_ALLOW_INDEX;
    expect(await sitemap()).toEqual([]);

    process.env.NEXT_PUBLIC_ALLOW_INDEX = "true";
    process.env.NEXT_PUBLIC_SITE_URL = "https://shadjewel.ir";
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const urls = (await sitemap()).map((e) => e.url);
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
    expect(urls).toContain("https://shadjewel.ir");
    expect(urls).toContain(encodeURI("https://shadjewel.ir/محصولات"));
    expect(urls).toContain(encodeURI("https://shadjewel.ir/درباره-ما"));
    expect(urls.some((u) => decodeURI(u).includes("سبد-خرید"))).toBe(false);
    expect(urls.some((u) => decodeURI(u).includes("تسویه"))).toBe(false);
    expect(urls.some((u) => u.includes("جستجو") || decodeURI(u).includes("جستجو"))).toBe(false);
    expect(urls.every((u) => [...u].every((ch) => ch.charCodeAt(0) <= 255))).toBe(true);
  });
});
