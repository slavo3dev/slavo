import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarRange, Check, Code2, FolderKanban, GraduationCap, ListChecks, Users } from "lucide-react";
import { getAcademyById, getTrack, professionLabels, skillTitle, tracks, tracksForAcademy } from "lib/learning/catalog";
import { assessmentReadinessLabel, isAssessmentReady, startHref } from "lib/learning/assessment/readiness";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { CatalogIconMark } from "@/components/Learning/catalog/icons";
import { AvailabilityBadge, CodingBadge, durationLabel, levelLabel } from "@/components/Learning/catalog/TrackBadges";
import { TrackAuthPrompt } from "@/components/Learning/catalog/TrackAuthPrompt";
import { Subscribe } from "@/components/Subscribe";

type Params = Promise<{ track: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return tracks.map((track) => ({ track: track.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const track = getTrack((await params).track);
  if (!track) return {};
  return {
    title: track.name,
    description: `${track.summary} ${track.description}`.slice(0, 300),
    alternates: { canonical: `/tracks/${track.slug}` },
  };
}

function Section({ id, title, icon, children }: { id: string; title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card as="section" aria-labelledby={id}>
      <div className="flex items-center gap-3">
        <span className="text-accent" aria-hidden="true">
          {icon}
        </span>
        <h2 id={id} className="text-lg font-semibold text-primary">
          {title}
        </h2>
      </div>
      <div className="mt-4 text-sm leading-6 text-secondary">{children}</div>
    </Card>
  );
}

export default async function TrackPage({ params }: { params: Params }) {
  const track = getTrack((await params).track);
  if (!track) notFound();
  const academy = getAcademyById(track.academyId);
  const related = tracksForAcademy(track.academyId).filter((other) => other.id !== track.id);
  const { availability } = track;
  const assessmentReady = isAssessmentReady(track.id);
  const crossListed = (track.crossListedIn ?? []).map((id) => getAcademyById(id)).filter((entry) => entry !== undefined);

  return (
    <div className="px-6 py-16 lg:px-8" data-track-id={track.id} data-catalog-version={track.catalogVersion}>
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <PageHeader
              serif
              breadcrumb={
                <nav aria-label="Breadcrumb">
                  <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0 text-secondary">
                    <li>
                      <Link href="/academies" className="font-medium hover:text-primary">
                        Academies
                      </Link>
                    </li>
                    <li aria-hidden="true">/</li>
                    <li>
                      {academy ? (
                        <Link href={`/academies/${academy.slug}`} className="font-medium hover:text-primary">
                          {academy.name}
                        </Link>
                      ) : null}
                    </li>
                  </ol>
                </nav>
              }
              eyebrow={academy?.name}
              title={track.name}
              description={<p>{track.description}</p>}
            />
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <AvailabilityBadge track={track} />
              <CodingBadge track={track} />
              <Badge tone="neutral">{levelLabel(track)}</Badge>
              {assessmentReady ? <Badge tone="accent">{assessmentReadinessLabel.ready}</Badge> : null}
            </div>
            {crossListed.length ? (
              <p className="mt-4 text-sm text-secondary">
                Also listed in{" "}
                {crossListed.map((other, index) => (
                  <span key={other.id}>
                    {index ? ", " : ""}
                    <Link href={`/academies/${other.slug}`} className="font-medium text-accent">
                      {other.name}
                    </Link>
                  </span>
                ))}
                .
              </p>
            ) : null}
          </div>

          <aside aria-labelledby="status-heading" className="self-start rounded-2xl bg-primary p-6 text-white sm:p-8">
            <div className="flex items-center gap-3">
              <CatalogIconMark name={track.icon} />
              <h2 id="status-heading" className="text-lg font-semibold">
                {availability.status === "available" ? "Start learning" : availability.status === "preview" ? "Try it now" : "Coming soon"}
              </h2>
            </div>
            <p className="mt-4 text-sm leading-6 text-border">{availability.note}</p>
            {availability.preview ? (
              <div className="mt-6">
                <ButtonLink href={availability.preview.href} variant="inverse">
                  {availability.preview.label}
                </ButtonLink>
              </div>
            ) : null}
            {assessmentReady ? (
              <div className="mt-6 border-t border-charcoal pt-6" data-testid="start-assessment">
                <p className="text-sm font-semibold text-white">Find your starting point</p>
                <p className="mt-2 text-sm leading-6 text-border">
                  Answer a few questions about your goals, experience and time, then take a 6–9 question placement check. It&rsquo;s a preview: nothing is saved, and
                  personalized plans come next.
                </p>
                <div className="mt-4">
                  <ButtonLink href={startHref(track)} variant={availability.preview ? "secondary" : "inverse"}>
                    Start the placement check
                  </ButtonLink>
                </div>
              </div>
            ) : null}
            <div className="mt-6 border-t border-charcoal pt-6">
              <p className="text-sm font-semibold text-white">Personalized plans are on the way.</p>
              <p className="mt-2 text-sm leading-6 text-border">
                {assessmentReady
                  ? "When plans open, your placement and the time you have will shape a plan sized to you."
                  : "You\u2019ll answer a few questions about your goals, experience and time, take a short placement check, and get a plan sized to you."}
                {availability.status === "planned" ? " Get an email when this track opens:" : ""}
              </p>
              {availability.status === "planned" ? (
                <div className="mt-4">
                  <Subscribe buttonClassName="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-glow focus-visible:ring-offset-2 focus-visible:ring-offset-primary" />
                </div>
              ) : null}
              <div className="mt-4">
                <TrackAuthPrompt trackPath={`/tracks/${track.slug}`} />
              </div>
            </div>
          </aside>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <Section id="outcomes-heading" title="What you'll be able to do" icon={<ListChecks className="h-5 w-5" />}>
            <ul className="m-0 list-none space-y-3 p-0">
              {track.outcomes.map((outcome) => (
                <li key={outcome} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  {outcome}
                </li>
              ))}
            </ul>
          </Section>
          <Section id="audience-heading" title="Who it's for" icon={<Users className="h-5 w-5" />}>
            <p>{track.audience.summary}</p>
            <ul className="m-0 mt-4 flex list-none flex-wrap gap-2 p-0" aria-label="Relevant professions">
              {professionLabels(track).map((label) => (
                <li key={label}>
                  <Badge tone="outline">{label}</Badge>
                </li>
              ))}
            </ul>
          </Section>
          <Section id="coding-heading" title="Coding" icon={<Code2 className="h-5 w-5" />}>
            <div className="mb-3">
              <CodingBadge track={track} />
            </div>
            <p>{track.coding.summary}</p>
          </Section>
          <Section id="before-heading" title="Before you start" icon={<GraduationCap className="h-5 w-5" />}>
            {track.prerequisiteSkills.length ? (
              <>
                <p>This track builds on:</p>
                <ul className="m-0 mt-3 list-none space-y-2 p-0">
                  {track.prerequisiteSkills.map((id) => (
                    <li key={id} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      {skillTitle(id)}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-muted">The placement check will add anything you&rsquo;re missing to your plan.</p>
              </>
            ) : (
              <p>No prior experience needed.</p>
            )}
            <p className="mt-3">Levels: {levelLabel(track).toLowerCase()}.</p>
          </Section>
          <Section id="projects-heading" title="Example projects" icon={<FolderKanban className="h-5 w-5" />}>
            <ul className="m-0 list-none space-y-4 p-0">
              {track.exampleProjects.map((project) => (
                <li key={project.title}>
                  <p className="font-semibold text-primary">{project.title}</p>
                  <p className="mt-1">{project.description}</p>
                </li>
              ))}
            </ul>
          </Section>
          <Section id="length-heading" title="Plan length" icon={<CalendarRange className="h-5 w-5" />}>
            <p>
              Planned plan lengths: <span className="font-semibold text-primary">{durationLabel(track)}</span>, sized to the time you have each week.
            </p>
          </Section>
        </div>

        {related.length ? (
          <section aria-labelledby="related-heading" className="mt-16">
            <h2 id="related-heading" className="text-2xl font-semibold text-primary">
              More in {academy?.name}
            </h2>
            <ul className="m-0 mt-6 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((other) => (
                <li key={other.id}>
                  <Link
                    href={`/tracks/${other.slug}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-sm font-medium text-primary hover:border-accent hover:no-underline"
                  >
                    {other.name}
                    <AvailabilityBadge track={other} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
