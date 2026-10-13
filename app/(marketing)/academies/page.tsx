import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getTrack, listAcademies, tracksForAcademy, academyCodingSummary } from "lib/learning/catalog";
import { ButtonLink, PageHeader } from "@/components/ui";
import { CatalogIconMark } from "@/components/Learning/catalog/icons";
import { AvailabilityBadge } from "@/components/Learning/catalog/TrackBadges";

export const metadata: Metadata = {
  title: "Academies",
  description: "Four academies for technical and non-technical professionals: AI for Everyone, Software Engineering, AI Engineering & Automation, and Digital Careers & Remote Life.",
  alternates: { canonical: "/academies" },
};

export default function AcademiesPage() {
  const academies = listAcademies();
  const aiFromZero = getTrack("ai-from-zero");

  return (
    <div className="px-6 py-16 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <PageHeader
          serif
          eyebrow="Never Stop Learning"
          title="Four academies. One way to learn."
          description={
            <p>
              Pick a direction: AI in your current job, software engineering, automation, or a location-independent career. Every academy uses the same
              approach: a short assessment, a plan sized to your time, and daily practice.
            </p>
          }
        />

        {aiFromZero?.availability.preview ? (
          <aside className="mt-10 flex flex-col gap-4 rounded-2xl bg-primary p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-glow">Available today</p>
              <p className="mt-2 text-lg font-semibold">{aiFromZero.name}: {aiFromZero.availability.preview.scope} preview</p>
              <p className="mt-1 text-sm text-border">{aiFromZero.availability.note}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href={aiFromZero.availability.preview.href} variant="inverse">
                {aiFromZero.availability.preview.label}
              </ButtonLink>
              <ButtonLink href="/start" variant="secondary">
                Find your starting point
              </ButtonLink>
            </div>
          </aside>
        ) : null}

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {academies.map((academy) => {
            const tracks = tracksForAcademy(academy.id);
            return (
              <section key={academy.id} aria-labelledby={`academy-${academy.id}`} className="flex flex-col rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                  <CatalogIconMark name={academy.icon} size="lg" />
                  <div>
                    <h2 id={`academy-${academy.id}`} className="text-2xl font-semibold text-primary">
                      <Link href={`/academies/${academy.slug}`} className="hover:text-accent hover:no-underline">
                        {academy.name}
                      </Link>
                    </h2>
                    <p className="mt-1 text-secondary">{academy.promise}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-muted">
                  {tracks.length} tracks · {academyCodingSummary(academy.id)}
                </p>
                <ul className="m-0 mt-5 list-none divide-y divide-border border-y border-border p-0">
                  {tracks.map((track) => (
                    <li key={track.id}>
                      <Link
                        href={`/tracks/${track.slug}`}
                        className="flex items-center justify-between gap-3 py-3 text-sm font-medium text-primary hover:text-accent hover:no-underline"
                      >
                        <span>{track.name}</span>
                        <AvailabilityBadge track={track} />
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-6">
                  <Link href={`/academies/${academy.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
                    Explore {academy.name}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </section>
            );
          })}
        </div>

        <p className="mt-10 max-w-3xl text-sm text-muted">
          Tracks marked &ldquo;Coming soon&rdquo; are in development and not open for enrollment. Personalized plans will open track by track; we
          only list what exists today as available.
        </p>
      </div>
    </div>
  );
}
