import { BlogTaxonomyRealtimeRefresh } from "@/components/shop/blog-taxonomy-realtime-refresh";
import type { Metadata } from "next";
import { privateRobots } from "@/lib/seo/indexing";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
 const { slug } = await params;
 return {
 title: `برچسب مقاله: ${slug}`,
 robots: privateRobots(),
 };
}

export default async function BlogTagPage({ params }: Props) {
 const { slug } = await params;
 return (
 <>
 <BlogTaxonomyRealtimeRefresh />

 <div className="w-full max-w-none space-y-4 p-6" dir="rtl">
 <h1 className="text-2xl font-bold text-primary">برچسب مقاله: {slug}</h1>
 <p className="text-muted-foreground text-sm">
 مقالات این برچسب — همیشه noindex.
 </p>
 </div>
 </>
 );
}
