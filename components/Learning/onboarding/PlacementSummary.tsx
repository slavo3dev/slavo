"use client";

import Link from "next/link";
import { BookOpen, Check, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import type { Track } from "lib/learning/catalog";
import type { PlacementResult, SkillPlacement } from "lib/learning/assessment/types";
import type { OnboardingAnswers } from "lib/learning/onboarding/answers";
import { estimateSchedule, formatHours } from "lib/learning/onboarding/schedule";
import { Badge, Button, ButtonLink, Card } from "@/components/ui";
import { formatDate } from "./ProfileSteps";

interface PlacementSummaryProps {
  result: PlacementResult;
  track: Track;
  answers: OnboardingAnswers;
  onRetake: () => void;
  onStartOver: () => void;
  onGenerate: () => void;
}

function SkillList({ skills, empty }: { skills: SkillPlacement[]; empty: string }) {
  if (!skills.length) return <p className="text-sm text-secondary">{empty}</p>;
  return (
    <ul className="m-0 list-none space-y-4 p-0">
      {skills.map((skill) => (
        <li key={skill.skillId}>
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-primary">
            {skill.title}
            {skill.safety ? <Badge tone="accent">Safety topic</Badge> : null}
          </p>
          <p className="mt-1 text-sm text-secondary">{skill.explanation}</p>
        </li>
      ))}
    </ul>
  );
}

export function PlacementSummary({ result, track, answers, onRetake, onStartOver, onGenerate }: PlacementSummaryProps) {
  const known = result.skills.filter((skill) => skill.placement === "skip");
  const review = result.skills.filter((skill) => skill.placement === "review");
  const learn = result.skills.filter((skill) => skill.placement === "learn");
  const estimate =
    answers.durationMonths && answers.sessionMinutes
      ? estimateSchedule({ durationMonths: answers.durationMonths, dailyMinutes: answers.sessionMinutes, studyDays: answers.studyDays, startDate: answers.startDate })
      : null;
  const matched = result.items.filter((item) => item.matched).length;

  return (
    <div className="space-y-8" data-testid="placement-summary" data-starting-level={result.startingLevel}>
      <div className="flex flex-wrap gap-2">
        <Badge tone="accent">Provisional placement</Badge>
        <Badge tone="outline">Preview: not saved</Badge>
      </div>

      <Card tone="dark" as="section" aria-labelledby="level-heading" padding="lg">
        <p className="text-sm font-medium text-border">Your starting point in {track.name}</p>
        <h2 id="level-heading" className="mt-2 text-2xl font-semibold text-white">
          {result.startingLevelLabel}
        </h2>
        <p className="mt-3 text-sm leading-6 text-border">{result.startingLevelExplanation}</p>
        <p className="mt-3 text-sm leading-6 text-border">
          Based on {result.items.length} questions. You chose the recommended approach on {matched} of them. This is a starting point for your plan, not a grade or a
          certificate.
        </p>
      </Card>

      <div className="grid gap-6 md:grid-cols-3">
        <Card as="section" aria-labelledby="known-heading">
          <div className="flex items-center gap-2">
            <Check className="h-5 w-5 text-success" aria-hidden="true" />
            <h2 id="known-heading" className="text-base font-semibold text-primary">
              You already know
            </h2>
          </div>
          <div className="mt-4">
            <SkillList skills={known} empty="Nothing yet that your plan can skip. That's normal for a first placement." />
          </div>
        </Card>
        <Card as="section" aria-labelledby="review-heading">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 id="review-heading" className="text-base font-semibold text-primary">
              To review
            </h2>
          </div>
          <div className="mt-4">
            <SkillList skills={review} empty="No skills to review." />
          </div>
        </Card>
        <Card as="section" aria-labelledby="learn-heading">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 id="learn-heading" className="text-base font-semibold text-primary">
              To learn from the basics
            </h2>
          </div>
          <div className="mt-4">
            <SkillList skills={learn} empty="No skills need to start from the basics." />
          </div>
        </Card>
      </div>

      <Card as="section" aria-labelledby="safety-heading">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 id="safety-heading" className="text-base font-semibold text-primary">
            Required AI safety topics
          </h2>
        </div>
        <p className="mt-2 text-sm text-secondary">Every plan includes these, however well you answered. Strong answers make them shorter, never skipped.</p>
        <ul className="m-0 mt-4 list-none space-y-2 p-0">
          {result.safetyTopics.map((skill) => (
            <li key={skill.skillId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-subtle px-4 py-3 text-sm">
              <span className="font-semibold text-primary">{skill.title}</span>
              <span className="text-secondary">{skill.placement === "learn" ? "Full lessons" : "Short review"}</span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card as="section" aria-labelledby="focus-heading">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 id="focus-heading" className="text-base font-semibold text-primary">
              Recommended curriculum focus
            </h2>
          </div>
          <ol className="mt-4 space-y-2 pl-5 text-sm text-secondary">
            {result.focus.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ol>
          {answers.outcomes.length ? (
            <>
              <p className="mt-4 text-sm font-semibold text-primary">Your goals, which your plan puts first:</p>
              <ul className="mt-2 space-y-1 pl-5 text-sm text-secondary">
                {answers.outcomes.map((outcome) => (
                  <li key={outcome}>{outcome}</li>
                ))}
              </ul>
            </>
          ) : null}
        </Card>
        <Card as="section" aria-labelledby="time-heading">
          <h2 id="time-heading" className="text-base font-semibold text-primary">
            Your plan settings
          </h2>
          <dl className="m-0 mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-secondary">Track</dt>
            <dd className="m-0 font-semibold text-primary">{track.name}</dd>
            <dt className="text-secondary">Plan length</dt>
            <dd className="m-0 font-semibold text-primary">{answers.durationMonths} months</dd>
            {estimate ? (
              <>
                <dt className="text-secondary">Each week</dt>
                <dd className="m-0 font-semibold text-primary">
                  {formatHours(estimate.weeklyHours)} ({estimate.studyDaysPerWeek} {estimate.studyDaysPerWeek === 1 ? "day" : "days"})
                </dd>
                <dt className="text-secondary">In total</dt>
                <dd className="m-0 font-semibold text-primary">about {formatHours(estimate.totalHours)}</dd>
                <dt className="text-secondary">Dates</dt>
                <dd className="m-0 font-semibold text-primary">
                  {formatDate(answers.startDate)} to {estimate.endDate ? formatDate(estimate.endDate) : "—"}
                </dd>
              </>
            ) : null}
          </dl>
        </Card>
      </div>

      <details className="rounded-2xl border border-border bg-white p-6">
        <summary className="cursor-pointer text-base font-semibold text-primary">Feedback on each question</summary>
        <ol className="mt-4 space-y-5 pl-5 text-sm">
          {result.items.map((item) => (
            <li key={item.itemId}>
              <p className="font-medium text-primary">{item.prompt}</p>
              <p className="mt-1 text-secondary">
                Your answer: {item.chosen} <span className="font-semibold text-primary">({item.matched ? "matches the recommended approach" : "a different approach is recommended"})</span>
              </p>
              <p className="mt-1 text-secondary">{item.feedback}</p>
            </li>
          ))}
        </ol>
      </details>

      <Card tone="highlight" as="section" aria-labelledby="next-heading">
        <h2 id="next-heading" className="text-base font-semibold text-primary">
          What happens next
        </h2>
        <p className="mt-2 text-sm text-secondary">
          Generate a plan from this placement: monthly milestones, weekly objectives and daily tasks sized to one {answers.sessionMinutes}-minute session on each study day. It&rsquo;s an
          unsaved preview, built on our server without AI, and it clears when you reload.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="accent" size="lg" onClick={onGenerate}>
            Generate my plan
          </Button>
          {track.availability.preview ? (
            <ButtonLink href={track.availability.preview.href} variant="secondary">
              {track.availability.preview.label}
            </ButtonLink>
          ) : null}
          <ButtonLink href={`/tracks/${track.slug}`} variant="secondary">
            About {track.name}
          </ButtonLink>
          <Button variant="ghost" onClick={onRetake}>
            Retake the placement check
          </Button>
          <Button variant="ghost" onClick={onStartOver}>
            Start over
          </Button>
        </div>
      </Card>
      <p className="text-xs text-muted">
        <Link href="/academies" className="font-medium text-secondary hover:text-primary">
          Browse all academies and tracks
        </Link>
      </p>
    </div>
  );
}
