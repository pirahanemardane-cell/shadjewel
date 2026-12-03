import type { ReactNode } from "react";
import { privatePageMetadata } from "@/lib/seo/indexing";

export const metadata = privatePageMetadata;

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
