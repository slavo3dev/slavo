import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLesson, lessonHref, lessonLibrary, moduleLessons } from "lib/learning/content/lessons";
import { scriptForLesson } from "lib/learning/microlearning/player";
import { LessonPlayerPage } from "@/components/Learning/player/LessonPlayerPage";

type Params = Promise<{ lesson: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return lessonLibrary.map((lesson) => ({ lesson: lesson.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const lesson = getLesson((await params).lesson);
  if (!lesson) return {};
  return {
    title: lesson.title,
    description: lesson.description,
    alternates: { canonical: lessonHref(lesson.id) },
    // Preview lessons stay out of search results until the content owner has reviewed them.
    robots: { index: false, follow: true },
  };
}

/**
 * A lesson in the universal player. The page passes only the public script
 * (no knowledge-check answers); answers are checked by /api/lessons/check.
 */
export default async function LessonPage({ params }: { params: Params }) {
  const lesson = getLesson((await params).lesson);
  if (!lesson) notFound();
  const sequence = moduleLessons(lesson.module.id);
  const position = sequence.findIndex((entry) => entry.id === lesson.id);
  const previous = position > 0 ? sequence[position - 1] : undefined;
  const next = position < sequence.length - 1 ? sequence[position + 1] : undefined;

  return (
    <div className="px-4 py-10 sm:px-6 sm:py-16 lg:px-8" data-lesson-id={lesson.id} data-skill-id={lesson.skillId} data-lesson-version={lesson.version}>
      <div className="mx-auto max-w-3xl space-y-8">
        <nav aria-label="Breadcrumb" className="text-sm">
          <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0 text-secondary">
            <li>
              <Link href="/academies" className="font-medium hover:text-primary">
                Academies
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>{lesson.module.title}</li>
            <li aria-hidden="true">/</li>
            <li>
              Lesson {position + 1} of {sequence.length}
            </li>
          </ol>
        </nav>

        <LessonPlayerPage script={scriptForLesson(lesson)} />

        <nav aria-label="Lessons in this module" className="flex flex-col gap-3 border-t border-border pt-6 text-sm sm:flex-row sm:justify-between">
          {previous ? (
            <Link href={lessonHref(previous.id)} className="font-semibold text-primary hover:text-accent">
              ← {previous.title}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={lessonHref(next.id)} className="font-semibold text-primary hover:text-accent">
              {next.title} →
            </Link>
          ) : null}
        </nav>
        <p className="text-sm text-secondary">
          Preview lesson, awaiting content review. Want it in a personal plan?{" "}
          <Link href="/start" className="font-semibold text-primary underline underline-offset-2">
            Find your starting point
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
