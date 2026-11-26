import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { RequireSession } from "@/components/app-shell/RequireSession";
import { AiMentorShell } from "@/components/Learning/mentor/AiMentor";

/**
 * Signed-in learning workspace (docs/slavo-3.0/07 §4; Phase 02B.2 Part B, B5): Today, My
 * journey, Review, Progress and the learning journal, on the saved-progress API. One layout for
 * every academy and track. The pages say so plainly when saving isn't switched on.
 *
 * B7: the AI Learning Mentor overlay sits around the header and pages, so opening it never
 * navigates and never unmounts the lesson player. It appears once the learner is signed in and
 * hides itself on /app/mentor, the human review workspace.
 */
export const metadata: Metadata = { robots: { index: false, follow: false } };

const LINKS = [
  { href: "/app/today", label: "Today" },
  { href: "/app/journey", label: "My journey" },
  { href: "/app/review", label: "Review" },
  { href: "/app/progress", label: "Progress" },
  { href: "/app/journal", label: "Journal" },
];

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-page">
      <AiMentorShell>
        <header className="border-b border-border bg-white px-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
            <Link href="/" className="text-xl font-bold tracking-tight text-primary hover:no-underline">
              Slavo<span className="text-accent">.</span>io
            </Link>
            <nav aria-label="Workspace">
              <ul className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-1 p-0 text-sm font-medium text-secondary">
                {LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="hover:text-primary">
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/dashboard" className="hover:text-primary">
                    Account
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </header>
        <main id="main">
          <RequireSession>{children}</RequireSession>
        </main>
      </AiMentorShell>
    </div>
  );
}
