"use client";

import type { ProgressResponse } from "lib/learning/api/contracts";
import { Card, PageHeader, ProgressBar } from "@/components/ui";
import { GoalCard } from "./GoalCard";
import { LoadGate } from "./WorkspaceStates";
import { useV1 } from "./useV1";

/** Progress: four signals kept separate. Completion never means mastery; time spent is never shown as learning. */
export function ProgressWorkspace() {
  const { load } = useV1<ProgressResponse>("/progress");
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:py-12">
      <PageHeader eyebrow="Your workspace" title="Progress" description="What you've completed, what you can recall, what you've demonstrated and what's due, each counted on its own." />
      <GoalCard />
      <LoadGate load={load} label="your progress">
        {(progress) => <Signals progress={progress} />}
      </LoadGate>
    </div>
  );
}

function Signal({ id, title, children, note }: { id: string; title: string; children: React.ReactNode; note: string }) {
  return (
    <Card as="section" aria-labelledby={id}>
      <h2 id={id} className="text-base font-semibold text-primary">
        {title}
      </h2>
      <div className="mt-2 text-sm text-secondary">{children}</div>
      <p className="mt-3 text-xs text-muted">{note}</p>
    </Card>
  );
}

function Signals({ progress }: { progress: ProgressResponse }) {
  const { completion, consistency, milestones, mastery, recall, reviews } = progress;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Signal id="completion" title="Completed" note="Sessions where every activity was done. Completion isn't the same as mastery.">
          <p>
            <span className="text-2xl font-semibold text-primary">{completion.sessionsCompleted}</span> sessions completed of {completion.sessionsScheduledToDate} scheduled so far · {completion.lessonsCompleted} lessons finished.
          </p>
          <ProgressBar className="mt-2" label="Sessions completed" value={completion.sessionsCompleted} max={Math.max(completion.sessionsScheduledToDate, 1)} />
        </Signal>
        <Signal id="recall" title="Recall" note="Server-graded questions, one try each. Every answer is kept as history.">
          {recall ? (
            <p>
              <span className="text-2xl font-semibold text-primary">{recall.correctFirstTry}</span> of {recall.answered} answered right · last 4 weeks: {recall.last28Correct} of {recall.last28Answered}.
            </p>
          ) : (
            <p>No recall answers yet.</p>
          )}
        </Signal>
        <Signal id="mastery" title="Demonstrated" note="At least 2 of 3 new questions right first time, plus your own explanation of your work (self-assessed). Credited skills came from your placement.">
          {mastery ? (
            <>
              <p>
                <span className="text-2xl font-semibold text-primary">{mastery.demonstrated}</span> of {mastery.totalSkills} skills demonstrated{mastery.credited ? ` · ${mastery.credited} credited from placement` : ""}.
              </p>
              {mastery.practiseAgain ? <p className="mt-1">{mastery.practiseAgain} to practise again.</p> : null}
              {mastery.needsMentorReview ? <p className="mt-1">{mastery.needsMentorReview} waiting for a mentor review.</p> : null}
              <ProgressBar className="mt-2" label="Skills demonstrated" value={mastery.demonstrated + mastery.credited} max={Math.max(mastery.totalSkills, 1)} />
            </>
          ) : null}
        </Signal>
        <Signal id="reviews" title="Refresh due" note="A missed or failed review only brings the review back sooner; it never removes what you demonstrated.">
          {reviews ? (
            <p>
              <span className="text-2xl font-semibold text-primary">{reviews.refreshDue}</span> {reviews.refreshDue === 1 ? "skill" : "skills"} due for a refresh{reviews.nextDue ? ` · next review ${reviews.nextDue}` : ""}.
            </p>
          ) : null}
        </Signal>
      </div>
      <Card as="section" aria-labelledby="consistency">
        <h2 id="consistency" className="text-base font-semibold text-primary">
          Consistency
        </h2>
        <p className="mt-2 text-sm text-secondary">
          {consistency.activeDaysLast28} of {consistency.studyDaysLast28} study days in the last 4 weeks.
          {progress.behindDays ? ` About ${progress.behindDays} study ${progress.behindDays === 1 ? "day" : "days"} behind your roadmap; your sessions continue where you stopped.` : ""}
        </p>
      </Card>
      <Card as="section" aria-labelledby="milestone-list">
        <h2 id="milestone-list" className="text-base font-semibold text-primary">
          Milestones
        </h2>
        <ul className="mt-2 space-y-1 text-sm text-secondary">
          {milestones.map((milestone) => (
            <li key={milestone.month}>
              Month {milestone.month} (by {milestone.date}): {milestone.milestone} {milestone.checkedIn ? "· checked in" : ""}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
