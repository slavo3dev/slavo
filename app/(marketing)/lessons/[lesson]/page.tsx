import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, CheckCircle2, Clock, Lightbulb, PenLine, ShieldCheck, Target } from "lucide-react";
import { dayOneLesson, getLesson, lessons, type AuthoredLesson } from "lib/learning/content/lessons";
import { getSkill } from "lib/learning/curriculum/skills";
import { Badge, Card, PageHeader } from "@/components/ui";

type Params = Promise<{ lesson: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return lessons.map((lesson) => ({ lesson: lesson.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const lesson = getLesson((await params).lesson);
  if (!lesson) return {};
  return {
    title: lesson.title,
    description: lesson.objective,
    alternates: { canonical: lesson.href },
    // Preview lessons stay out of search results until the content owner has reviewed them.
    robots: { index: false, follow: true },
  };
}

function Section({ id, title, icon, children }: { id: string; title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card as="section" aria-labelledby={`${id}-heading`} id={id} className="scroll-mt-24">
      <div className="flex items-center gap-3">
        <span className="text-accent" aria-hidden="true">
          {icon}
        </span>
        <h2 id={`${id}-heading`} className="text-lg font-semibold text-primary">
          {title}
        </h2>
      </div>
      <div className="mt-4 space-y-4 text-sm leading-7 text-secondary">{children}</div>
    </Card>
  );
}

/** The module's lessons in order, including the 2.0 Day 1 lesson for AI From Zero. */
function moduleLessons(lesson: AuthoredLesson): { id: string; href: string; title: string }[] {
  const written = lessons.filter((entry) => entry.module.id === lesson.module.id).sort((a, b) => a.order - b.order);
  return lesson.module.id === "afz-module-1" ? [dayOneLesson, ...written] : written;
}

export default async function LessonPage({ params }: { params: Params }) {
  const lesson = getLesson((await params).lesson);
  if (!lesson) notFound();
  const skill = getSkill(lesson.skillId);
  const sequence = moduleLessons(lesson);
  const position = sequence.findIndex((entry) => entry.id === lesson.id);
  const previous = position > 0 ? sequence[position - 1] : undefined;
  const next = position < sequence.length - 1 ? sequence[position + 1] : undefined;

  return (
    <div className="px-6 py-16 lg:px-8" data-lesson-id={lesson.id} data-skill-id={lesson.skillId}>
      <div className="mx-auto max-w-3xl space-y-8">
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
                <li>{lesson.module.title}</li>
              </ol>
            </nav>
          }
          eyebrow={`Lesson ${position + 1} of ${sequence.length}`}
          title={lesson.title}
          description={lesson.objective}
        />
        <div className="flex flex-wrap gap-2">
          <Badge tone="accent">Preview lesson</Badge>
          <Badge tone="outline">
            <Clock className="h-3 w-3" aria-hidden="true" />
            About {lesson.minutes} minutes
          </Badge>
          {skill?.safety.essential ? (
            <Badge tone="neutral">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Required safety topic
            </Badge>
          ) : null}
        </div>
        <p role="note" className="rounded-xl bg-tint px-4 py-3 text-sm text-primary">
          Nothing on this page is saved. Do the exercise in your own notes, and keep confidential information out of any AI tool you use.
        </p>

        <Section id="objective" title="Objective" icon={<Target className="h-5 w-5" />}>
          <p>{lesson.objective}</p>
        </Section>

        <Section id="explanation" title="Explanation" icon={<BookOpen className="h-5 w-5" />}>
          {lesson.explanation.map((part) => (
            <div key={part.heading}>
              <h3 className="text-base font-semibold text-primary">{part.heading}</h3>
              {part.body.map((paragraph) => (
                <p key={paragraph} className="mt-2">
                  {paragraph}
                </p>
              ))}
            </div>
          ))}
        </Section>

        <Section id="example" title={`Example: ${lesson.example.title}`} icon={<Lightbulb className="h-5 w-5" />}>
          {lesson.example.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </Section>

        <Section id="exercise" title={`Exercise: ${lesson.exercise.title}`} icon={<PenLine className="h-5 w-5" />}>
          <p>{lesson.exercise.instructions}</p>
          <ol className="list-decimal space-y-2 pl-5">
            {lesson.exercise.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {lesson.safetyNote ? <p className="font-medium text-primary">{lesson.safetyNote}</p> : null}
          <details className="rounded-xl bg-subtle px-4 py-3">
            <summary className="cursor-pointer font-semibold text-primary">Quick check: {lesson.check.question}</summary>
            <p className="mt-2">{lesson.check.answer}</p>
          </details>
        </Section>

        <Section id="completion" title="You've completed this lesson when" icon={<CheckCircle2 className="h-5 w-5" />}>
          <ul className="list-disc space-y-1 pl-5">
            {lesson.completion.map((criterion) => (
              <li key={criterion}>{criterion}</li>
            ))}
          </ul>
          <p className="text-xs">Self-assessed. This lesson isn&rsquo;t graded and doesn&rsquo;t issue a certificate.</p>
        </Section>

        <nav aria-label="Lessons in this module" className="flex flex-col gap-3 border-t border-border pt-6 text-sm sm:flex-row sm:justify-between">
          {previous ? (
            <Link href={previous.href} className="font-semibold text-primary hover:text-accent">
              ← {previous.title}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={next.href} className="font-semibold text-primary hover:text-accent">
              {next.title} →
            </Link>
          ) : null}
        </nav>
        <p className="text-sm text-secondary">
          Want this in a personal plan?{" "}
          <Link href="/start" className="font-semibold text-primary underline underline-offset-2">
            Find your starting point
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
