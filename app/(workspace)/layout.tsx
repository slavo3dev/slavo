import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { RequireSession } from "@/components/app-shell/RequireSession";

/**
 * Signed-in learning workspace (docs/slavo-3.0/07 §4): one layout for every
 * academy and track. No routes use it yet: /app/today and friends arrive with
 * persistence (Phase 2), after the database readiness gate.
 */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-page">
      <header className="border-b border-border bg-white px-6 lg:px-8">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between">
          <Link href="/" className="text-xl font-bold tracking-tight text-primary hover:no-underline">
            Slavo<span className="text-accent">.</span>io
          </Link>
          <nav aria-label="Workspace">
            <ul className="m-0 flex list-none items-center gap-6 p-0 text-sm font-medium text-secondary">
              <li>
                <Link href="/dashboard" className="hover:text-primary">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/academies" className="hover:text-primary">
                  Academies
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main id="main">
        <RequireSession>{children}</RequireSession>
      </main>
    </div>
  );
}
