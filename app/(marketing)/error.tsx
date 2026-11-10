"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui";

export default function MarketingError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Page error:", error.digest ?? error.message);
  }, [error]);

  return (
    <section className="px-6 py-24 lg:px-8">
      <div className="mx-auto max-w-xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Something went wrong</p>
        <h1 className="mt-3 font-serif text-4xl text-primary">This page didn&rsquo;t load.</h1>
        <p className="mt-4 text-secondary">Please try again. If it keeps happening, come back in a few minutes.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button onClick={reset}>Try again</Button>
          <ButtonLink href="/" variant="secondary">
            Go to the homepage
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
