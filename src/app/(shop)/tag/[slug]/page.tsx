import { CatalogRealtimeRefresh } from "@/components/shop/catalog-realtime-refresh";
import type { Metadata } from "next";
import { privateRobots } from "@/lib/seo/indexing";

type Props = { params: Promise<{ slug: string }> };

/** برچسب محصول: برای کاربر قابل‌مشاهده، برای موتور جستجو هیچ‌وقت ایندکس نشود */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
 const { slug } = await params;
 return {
 title: `برچسب: ${slug}`,
 robots: privateRobots(),
 };
}

export default async function ProductTagPage({ params }: Props) {
 const { slug } = await params;
 return (
 <>
 <CatalogRealtimeRefresh />

 <div className="w-full max-w-none space-y-4 p-6" dir="rtl">
 <h1 className="text-2xl font-bold text-primary">برچسب: {slug}</h1>
 <p className="text-muted-foreground text-sm">
 لیست محصولات این برچسب به‌زودی — این صفحه برای موتورهای جستجو noindex است.
 </p>
 </div>
 </>
 );
}
