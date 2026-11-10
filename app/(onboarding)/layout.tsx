import type { ReactNode } from "react";
import Link from "next/link";

/**
 * Focused layout for onboarding and the placement assessment (/start, Phase
 * 01B): logo and an exit link only, no site navigation or footer, so the
 * learner can finish without distraction.
 */
export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-page">
      <header className="px-6 lg:px-8">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between">
          <Link href="/" className="text-xl font-bold tracking-tight text-primary hover:no-underline">
            Slavo<span className="text-accent">.</span>io
          </Link>
          <Link href="/academies" className="text-sm font-medium text-secondary hover:text-primary">
            Exit
          </Link>
        </div>
      </header>
      <main id="main" className="px-6 pb-16 lg:px-8">
        <div className="mx-auto max-w-3xl">{children}</div>
      </main>
    </div>
  );
}
