"use client";

import { CalendarDays, CheckCircle2, Flag, RefreshCw, ShieldCheck } from "lucide-react";
import type { SessionPreview } from "lib/learning/curriculum/service.types";
import type { PlayerState } from "lib/learning/microlearning/player";
import { scriptDone } from "lib/learning/microlearning/player";
import { stageLabels } from "lib/learning/microlearning/sessions";
import { Badge, Button, Card } from "@/components/ui";
import { LessonPlayer } from "@/components/Learning/player/LessonPlayer";
import { formatDate } from "./ProfileSteps";

const WEEKDAY: Record<string, string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
const AVAILABILITY = { lesson: "Written lesson", outline: "Outline: lesson not written yet", self_guided: "Self-guided" } as const;

export type TodayLoad = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: SessionPreview };

interface TodayViewProps {
  load: TodayLoad;
  playing: boolean;
  playerStates: Record<string, PlayerState>;
  onPlayerState: (state: PlayerState) => void;
  onPlay: (playing: boolean) => void;
  onDate: (date: string | null) => void;
  onBackToPlan: () => void;
}

const dayLabel = (iso: string, weekday?: string) => `${weekday ? `${WEEKDAY[weekday]}, ` : ""}${formatDate(iso)}`;

/**
 * Today (session-only preview): today's date in the learner's time zone, the
 * session's objective, activities, reviews and upcoming milestones, with the
 * player for the session. Progress lives in memory in this tab and is
 * labelled as unsaved; nothing is sent to the server except the plan request.
 */
export function TodayView({ load, playing, playerStates, onPlayerState, onPlay, onDate, onBackToPlan }: TodayViewProps) {
  if (load.status === "loading") {
    return (
      <p role="status" className="text-sm text-secondary">
        Preparing today&rsquo;s session…
      </p>
    );
  }
  if (load.status === "error") {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-xl border border-border bg-white px-4 py-3 text-sm text-danger">
          {load.message}
        </p>
        <Button variant="secondary" onClick={onBackToPlan}>
          Back to your plan
        </Button>
      </div>
    );
  }

  const { today, session, script } = load.data;
  const state = script ? playerStates[script.id] : undefined;
  const complete = Boolean(script && state && state.step >= script.steps.length && scriptDone(script, state));

  if (playing && script) {
    return <LessonPlayer script={script} state={state} onStateChange={onPlayerState} exit={{ label: "Back to Today", onExit: () => onPlay(false) }} />;
  }

  const previewing = session.date !== today;
  return (
    <div className="space-y-6" data-testid="today" data-state={session.state} data-date={session.date}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="accent">Unsaved preview</Badge>
        {previewing ? <Badge tone="outline">Previewing another day</Badge> : <Badge tone="neutral">Today</Badge>}
        {complete ? (
          <Badge tone="accent">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Session complete (not saved)
          </Badge>
        ) : null}
      </div>

      <div>
        <p className="flex items-center gap-2 text-sm text-secondary">
          <CalendarDays className="h-4 w-4 text-accent" aria-hidden="true" />
          {dayLabel(session.date, session.weekday)} · {session.timeZone.replace(/_/g, " ")}
        </p>
        {previewing ? (
          <p className="mt-1 text-sm text-muted">
            Today is {formatDate(today)} in your time zone.{" "}
            <button type="button" className="font-semibold text-primary underline underline-offset-2" onClick={() => onDate(null)}>
              Back to today
            </button>
          </p>
        ) : null}
      </div>

      {session.state === "scheduled" && script ? (
        <Card as="section" aria-labelledby="today-session" padding="lg" tone="dark">
          <p className="text-sm font-medium text-border">{session.session ? `${session.session.minutes}-minute ${session.session.name}` : "Today's study"}</p>
          <h2 id="today-session" className="mt-2 text-2xl font-semibold text-white">
            {session.month ? `Month ${session.month.index + 1}: ${session.month.milestone}` : "Today's session"}
          </h2>
          <p className="mt-3 text-sm leading-6 text-border">{session.objective}</p>
          <ul className="m-0 mt-4 flex list-none flex-wrap gap-2 p-0">
            {session.stages.map((entry) => (
              <li key={entry.stage} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                {stageLabels[entry.stage]} {entry.minutes} min
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="accent" size="lg" onClick={() => onPlay(true)}>
              {complete ? "Go through it again" : state && state.step >= 0 ? "Resume the session" : "Start the session"}
            </Button>
          </div>
        </Card>
      ) : null}

      {session.state === "rest_day" ? (
        <Card as="section" aria-labelledby="today-rest">
          <h2 id="today-rest" className="text-lg font-semibold text-primary">
            No session {previewing ? "on this day" : "today"}
          </h2>
          <p className="mt-2 text-sm text-secondary">It isn&rsquo;t one of your study days (or it&rsquo;s a buffer day). Rest, or catch up on anything unfinished.</p>
        </Card>
      ) : null}
      {session.state === "before_start" ? (
        <Card as="section" aria-labelledby="today-before">
          <h2 id="today-before" className="text-lg font-semibold text-primary">
            Your plan hasn&rsquo;t started yet
          </h2>
          <p className="mt-2 text-sm text-secondary">You can preview your first session now; it&rsquo;s the same session you&rsquo;ll see on the day.</p>
        </Card>
      ) : null}
      {session.state === "after_end" ? (
        <Card as="section" aria-labelledby="today-after">
          <h2 id="today-after" className="text-lg font-semibold text-primary">
            This plan has ended
          </h2>
          <p className="mt-2 text-sm text-secondary">Generate a new plan to keep going.</p>
        </Card>
      ) : null}
      {session.state !== "scheduled" && session.nextSession ? (
        <Button variant="secondary" onClick={() => onDate(session.nextSession?.date ?? null)}>
          Preview the {session.state === "before_start" ? "first" : "next"} session: {dayLabel(session.nextSession.date)}
        </Button>
      ) : null}

      {session.activities.length ? (
        <Card as="section" aria-labelledby="today-activities">
          <h2 id="today-activities" className="text-base font-semibold text-primary">
            Activities ({session.plannedMinutes} min)
          </h2>
          <ul className="m-0 mt-3 list-none divide-y divide-border p-0">
            {session.activities.map((activity) => (
              <li key={activity.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex flex-wrap items-center gap-2 text-sm text-primary">
                  <Badge tone="neutral">{stageLabels[activity.stage]}</Badge>
                  <span className="font-medium">
                    {activity.title}
                    {activity.part ? ` (part ${activity.part.index} of ${activity.part.of})` : ""}
                  </span>
                  {activity.safety ? (
                    <Badge tone="accent">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Safety topic
                    </Badge>
                  ) : null}
                  <Badge tone={activity.availability === "outline" ? "outline" : "neutral"}>{AVAILABILITY[activity.availability]}</Badge>
                </span>
                <span className="text-sm text-muted">{activity.minutes} min</span>
              </li>
            ))}
          </ul>
          {session.availability.outline ? (
            <p className="mt-3 text-sm text-secondary">
              {session.availability.outline} {session.availability.outline === 1 ? "activity is an outline" : "activities are outlines"}: the lesson isn&rsquo;t written yet. The session shows its goals but
              doesn&rsquo;t count it as learned.
            </p>
          ) : null}
        </Card>
      ) : null}

      {session.reviews.length ? (
        <Card as="section" aria-labelledby="today-reviews">
          <h2 id="today-reviews" className="flex items-center gap-2 text-base font-semibold text-primary">
            <RefreshCw className="h-4 w-4 text-accent" aria-hidden="true" />
            Spaced reviews due
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-secondary">
            {session.reviews.map((review) => (
              <li key={review.skillId}>{review.title}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      {session.milestones.length ? (
        <Card as="section" aria-labelledby="today-milestones">
          <h2 id="today-milestones" className="flex items-center gap-2 text-base font-semibold text-primary">
            <Flag className="h-4 w-4 text-accent" aria-hidden="true" />
            Upcoming milestones
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-secondary">
            {session.milestones.map((milestone) => (
              <li key={milestone.month}>
                Month {milestone.month + 1}: {milestone.milestone}, by {formatDate(milestone.date)}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-3 border-t border-border pt-6">
        <Button variant="secondary" onClick={onBackToPlan}>
          Back to your plan
        </Button>
      </div>
    </div>
  );
}
