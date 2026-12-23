import type { ReactNode } from "react";
import { MainNavigation } from "@/components/Layout/MainNavigation";
import { Footer } from "@/components/Footer";
import { getAllPosts } from "@/lib/posts-lib";
import { getCategories } from "@/lib/helpers";

/**
 * Public-site chrome for App Router pages: the same navigation and footer as
 * the Pages Router. Blog categories for the nav are read on the server at
 * build time instead of from /api/categories.
 */
export function MarketingChrome({ children }: { children: ReactNode }) {
  const categories = getCategories(getAllPosts());
  return (
    <>
      <MainNavigation categories={categories} />
      <main id="main" className="min-h-[60vh] bg-page">
        {children}
      </main>
      <Footer />
    </>
  );
}
