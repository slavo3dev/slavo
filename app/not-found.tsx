import type { Metadata } from "next";
import { MarketingChrome } from "@/components/app-shell/MarketingChrome";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/** 404 for App Router routes (e.g. an unknown academy or track) and unmatched URLs. */
export default function NotFound() {
  return (
    <MarketingChrome>
      <section className="px-6 py-24 lg:px-8">
        <div className="mx-auto max-w-xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">404</p>
          <h1 className="mt-3 font-serif text-4xl text-primary">We couldn&rsquo;t find that page.</h1>
          <p className="mt-4 text-secondary">It may have moved, or the link may be wrong.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/academies">Browse academies</ButtonLink>
            <ButtonLink href="/" variant="secondary">
              Go to the homepage
            </ButtonLink>
          </div>
        </div>
      </section>
    </MarketingChrome>
  );
}
