import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Code2 } from "lucide-react";
import { academies, academyCodingSummary, crossListedTracks, getAcademy, getAcademyById, getTrackById, plannedAdditionsFor, tracksForAcademy } from "lib/learning/catalog";
import { Card, PageHeader } from "@/components/ui";
import { CatalogIconMark } from "@/components/Learning/catalog/icons";
import { TrackCard } from "@/components/Learning/catalog/TrackCard";
import { CodingBadge } from "@/components/Learning/catalog/TrackBadges";

type Params = Promise<{ academy: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return academies.map((academy) => ({ academy: academy.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const academy = getAcademy((await params).academy);
  if (!academy) return {};
  return {
    title: academy.name,
    description: `${academy.promise} ${academy.description}`.slice(0, 300),
    alternates: { canonical: `/academies/${academy.slug}` },
  };
}

export default async function AcademyPage({ params }: { params: Params }) {
  const academy = getAcademy((await params).academy);
  if (!academy) notFound();
  const tracks = tracksForAcademy(academy.id);
  const alsoListed = crossListedTracks(academy.id);
  const roadmap = plannedAdditionsFor(academy.id);

  return (
    <div className="px-6 py-16 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <PageHeader
          serif
          breadcrumb={
            <nav aria-label="Breadcrumb">
              <Link href="/academies" className="font-medium text-secondary hover:text-primary">
                ← All academies
              </Link>
            </nav>
          }
          eyebrow="Academy"
          title={academy.name}
          description={
            <>
              <p className="font-medium text-primary">{academy.promise}</p>
              <p className="mt-3">{academy.description}</p>
            </>
          }
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          <Card as="section" aria-labelledby="who-heading">
            <h2 id="who-heading" className="text-lg font-semibold text-primary">
              Who it&rsquo;s for
            </h2>
            <ul className="m-0 mt-4 list-none space-y-3 p-0 text-sm text-secondary">
              {academy.whoItsFor.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>
          <Card as="section" aria-labelledby="learn-heading">
            <h2 id="learn-heading" className="text-lg font-semibold text-primary">
              What you&rsquo;ll learn
            </h2>
            <ul className="m-0 mt-4 list-none space-y-3 p-0 text-sm text-secondary">
              {academy.whatYouLearn.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>
          <Card as="section" aria-labelledby="coding-heading">
            <div className="flex items-center gap-3">
              <Code2 className="h-5 w-5 text-accent" aria-hidden="true" />
              <h2 id="coding-heading" className="text-lg font-semibold text-primary">
                Coding
              </h2>
            </div>
            <p className="mt-4 text-sm text-secondary">{academyCodingSummary(academy.id)}</p>
            <ul className="m-0 mt-4 list-none space-y-2 p-0 text-sm">
              {tracks.map((track) => (
                <li key={track.id} className="flex items-center justify-between gap-3">
                  <span className="text-primary">{track.name}</span>
                  <CodingBadge track={track} />
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <section aria-labelledby="tracks-heading" className="mt-16">
          <div className="flex items-center gap-4">
            <CatalogIconMark name={academy.icon} />
            <h2 id="tracks-heading" className="text-2xl font-semibold text-primary">
              Tracks in {academy.name}
            </h2>
          </div>
          <p className="mt-3 max-w-3xl text-secondary">
            Every track has the same structure: a short placement assessment, a plan sized to your time, daily practice and a final project.
          </p>
          <ul className="m-0 mt-8 grid list-none gap-6 p-0 md:grid-cols-2 xl:grid-cols-3">
            {tracks.map((track) => (
              <li key={track.id}>
                <TrackCard track={track} showOutcomes />
              </li>
            ))}
          </ul>
        </section>

        {alsoListed.length ? (
          <section aria-labelledby="also-heading" className="mt-16">
            <h2 id="also-heading" className="text-2xl font-semibold text-primary">
              Also relevant from other academies
            </h2>
            <ul className="m-0 mt-8 grid list-none gap-6 p-0 md:grid-cols-2 xl:grid-cols-3">
              {alsoListed.map((track) => (
                <li key={track.id}>
                  <TrackCard track={track} showOutcomes />
                  <p className="mt-2 text-sm text-secondary">Part of {getAcademyById(track.academyId)?.name}.</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {roadmap.length ? (
          <section aria-labelledby="roadmap-heading" className="mt-16">
            <h2 id="roadmap-heading" className="text-2xl font-semibold text-primary">
              On the roadmap
            </h2>
            <p className="mt-3 max-w-3xl text-secondary">Future tracks we plan to add. They aren&rsquo;t open yet and have no pages, placement checks or lessons.</p>
            <ul className="m-0 mt-8 grid list-none gap-4 p-0 md:grid-cols-2">
              {roadmap.map((addition) => (
                <li key={addition.proposedSlug} className="rounded-2xl border border-dashed border-border bg-white p-5">
                  <p className="font-semibold text-primary">{addition.name}</p>
                  <p className="mt-1 text-sm text-secondary">{addition.summary}</p>
                  <p className="mt-3 text-sm text-secondary">
                    Today:{" "}
                    {addition.coveredTodayBy.map((id, index) => {
                      const covering = getTrackById(id);
                      return covering ? (
                        <span key={id}>
                          {index ? " and " : ""}
                          <Link href={`/tracks/${covering.slug}`} className="font-medium text-accent">
                            {covering.name}
                          </Link>
                        </span>
                      ) : null;
                    })}
                    .
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
