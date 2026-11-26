"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarClock, Info, Lock, RotateCcw } from "lucide-react";
import type { CompleteResponse, ProfileResponse, TodayResponse } from "lib/learning/api/contracts";
import { eventId, v1 } from "lib/learning/api/client";
import { explanationKey, initialPlayerState, type PlayerBlock, type PlayerScript, type PlayerState } from "lib/learning/microlearning/player";
import { LessonPlayer, type PlayerServer } from "@/components/Learning/player/LessonPlayer";
import { useAiMentorLesson, type AiMentorLessonRef } from "@/components/Learning/mentor/AiMentor";
import { Badge, Button, ButtonLink, Card, PageHeader } from "@/components/ui";
import { LoadGate } from "./WorkspaceStates";
import { useV1 } from "./useV1";

/**
 * Today (Phase 02B.2 Part B, B5): the saved session for today, composed on the server from the
 * learner's record (recall first, then any practice-again, then new work), and played in the
 * shared player. Answers are graded by the server; evidence is saved as the learner works.
 */
export function TodayWorkspace() {
  const { load, reload } = useV1<TodayResponse>("/today");
  const profile = useV1<ProfileResponse>("/profile");
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 lg:py-12">
      <PageHeader eyebrow="Your workspace" title="Today" description="One session a day: recall what you learned, practise, explain your work and reflect." />
      <LoadGate load={load} label="today's session">
        {(day) => <TodayBody day={day} goal={profile.load.status === "ready" ? profile.load.data.learningGoal : null} onCompleted={reload} />}
      </LoadGate>
    </div>
  );
}

function blocksOf(script: PlayerScript): PlayerBlock[] {
  return script.steps.flatMap((step) => step.blocks);
}

/** The player's state rebuilt from the server's verified progress, so any device can resume. */
function stateFrom(day: TodayResponse): PlayerState | undefined {
  if (!day.script) return undefined;
  const state = initialPlayerState(day.script);
  const progress = day.progress;
  if (!progress) return state;
  for (const block of blocksOf(day.script)) {
    const check = progress.checks[block.id];
    if (block.type === "knowledge_check" && check) state.checks[block.id] = { attempts: check.attempts, correct: check.correct, revealed: check.revealed };
    const items = progress.items[block.id];
    if (items !== undefined) {
      if (block.type === "exercise") state.ticks[block.id] = block.criteria.slice(0, items);
      if (block.type === "checklist") state.ticks[block.id] = block.items.slice(0, items);
      if (block.type === "flashcards") state.cards[block.id] = Object.fromEntries(block.cards.slice(0, items).map((card) => [card.id, "again" as const]));
    }
  }
  state.texts = { ...(progress.texts ?? {}) };
  state.recall = { ...(progress.recall ?? {}) };
  return state;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * The lesson the AI Learning Mentor should talk about (B7): while playing, the current step's
 * lesson and the step itself (so the server knows when a graded question is on screen);
 * otherwise the session's first lesson. The server checks both belong to this learner's session.
 */
function mentorLessonRef(day: TodayResponse, state: PlayerState | undefined, playing: boolean): AiMentorLessonRef | null {
  const script = day.script;
  if (!script || !day.sessionId) return null;
  const lessonOf = (step: PlayerScript["steps"][number]) => step.lessonId ?? step.blocks.map((block) => ("lessonId" in block ? block.lessonId : undefined)).find(Boolean);
  if (playing && state && state.step >= 0 && state.step < script.steps.length) {
    const step = script.steps[state.step];
    const lessonId = lessonOf(step);
    if (lessonId) return { sessionId: day.sessionId, lessonId, stepId: step.id };
  }
  const first = script.steps.find((step) => step.stage === "learn" && lessonOf(step)) ?? script.steps.find((step) => lessonOf(step));
  const lessonId = first ? lessonOf(first) : undefined;
  return lessonId ? { sessionId: day.sessionId, lessonId } : null;
}

function TodayBody({ day, goal, onCompleted }: { day: TodayResponse; goal: string | null; onCompleted: () => Promise<void> }) {
  const [state, setState] = useState<PlayerState | undefined>(() => stateFrom(day));
  const [playing, setPlaying] = useState(false);
  const [save, setSave] = useState<SaveStatus>("idle");
  const [result, setResult] = useState<CompleteResponse | { error: string } | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const composition = day.composition;
  const sessionId = day.sessionId;
  useAiMentorLesson(mentorLessonRef(day, state, playing));

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const run = async (request: Promise<{ ok: boolean }>) => {
    setSave("saving");
    const response = await request;
    setSave(response.ok ? "saved" : "error");
  };
  const later = (key: string, task: () => void) => {
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(task, 700);
  };

  /** Saves what changed between two player states: ticks, card ratings, notes, reflection, explanations. */
  const persist = (previous: PlayerState | undefined, next: PlayerState) => {
    if (!day.script || !sessionId || day.status !== "issued") return;
    for (const block of blocksOf(day.script)) {
      const id = block.id;
      if (block.type === "exercise" || block.type === "checklist") {
        const count = next.ticks[id]?.length ?? 0;
        if (count !== (previous?.ticks[id]?.length ?? 0)) void run(v1(`/sessions/${sessionId}/evidence/${id}`, { method: "PUT", body: { clientEventId: eventId(), kind: block.type, itemsDone: count } }));
      } else if (block.type === "flashcards") {
        const count = Object.keys(next.cards[id] ?? {}).length;
        if (count !== Object.keys(previous?.cards[id] ?? {}).length) void run(v1(`/sessions/${sessionId}/evidence/${id}`, { method: "PUT", body: { clientEventId: eventId(), kind: "flashcards", itemsDone: count } }));
      } else if (block.type === "reflection") {
        const text = next.texts[id] ?? "";
        if (text !== (previous?.texts[id] ?? "") && text.trim()) later(id, () => void run(v1(`/sessions/${sessionId}/reflection`, { method: "PUT", body: { clientEventId: eventId(), text: text.trim() } })));
      } else if (block.type === "project" || block.type === "self_recall") {
        const text = next.texts[id] ?? "";
        if (text !== (previous?.texts[id] ?? "") && text.trim()) later(id, () => void run(v1(`/sessions/${sessionId}/evidence/${id}`, { method: "PUT", body: { clientEventId: eventId(), kind: block.type, itemsDone: 0, note: text.trim() } })));
      } else if (block.type === "explanation") {
        const keys = block.prompts.map((prompt) => prompt.id);
        const changed = keys.some((key) => (next.texts[explanationKey(id, key)] ?? "") !== (previous?.texts[explanationKey(id, key)] ?? ""));
        const answers = Object.fromEntries(keys.map((key) => [key, (next.texts[explanationKey(id, key)] ?? "").trim()]).filter(([, value]) => value));
        if (changed && Object.keys(answers).length) later(id, () => void run(v1(`/sessions/${sessionId}/explanation/${id}`, { method: "PUT", body: { clientEventId: eventId(), answers } })));
      }
    }
  };

  const server: PlayerServer = {
    check: async ({ lessonId, version, checkId, optionId }) => {
      const response = await v1<{ correct: boolean; attempt: number; revealed: boolean; feedback: string; explanation?: string; correctOptionId?: string }>(`/sessions/${sessionId}/checks`, { method: "POST", body: { lessonId, lessonVersion: version, checkId, optionId } });
      if (!response.ok) return { ok: false, message: response.message };
      const data = response.data;
      return { ok: true, data: { correct: data.correct, feedback: data.feedback, ...(data.explanation ? { explanation: data.explanation } : {}), ...(data.correctOptionId ? { correctOptionId: data.correctOptionId } : {}) } };
    },
    recall: async ({ blockId, optionId }) => {
      const response = await v1<{ correct: boolean; counts: boolean; correctOptionId: string; explanation: string }>(`/sessions/${sessionId}/recall`, { method: "POST", body: { blockId, optionId } });
      if (!response.ok) return { ok: false, message: response.message };
      return { ok: true, data: { optionId, correct: response.data.correct, counts: response.data.counts, correctOptionId: response.data.correctOptionId, explanation: response.data.explanation } };
    },
  };

  const complete = async () => {
    Object.values(timers.current).forEach(clearTimeout);
    if (state) persist(undefined, state);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const response = await v1<CompleteResponse>(`/sessions/${sessionId}/complete`, { method: "POST", body: { clientEventId: eventId() } });
    setResult(response.ok ? response.data : { error: response.message });
  };

  const titleOf = (skillId: string) => composition?.recall.find((item) => item.skillId === skillId)?.title ?? day.script?.steps.find((step) => step.blocks.some((block) => "skillId" in block && block.skillId === skillId))?.title.replace(/^.*?: /, "") ?? skillId;

  if (playing && day.script && sessionId) {
    const finished = state && state.step >= day.script.steps.length;
    return (
      <div className="space-y-6">
        <LessonPlayer
          script={day.script}
          state={state}
          headingLevel={2}
          server={server}
          onStateChange={(next) => {
            persist(state, next);
            setState(next);
          }}
          exit={{ label: "Back to Today", onExit: () => setPlaying(false) }}
        />
        <p role="status" aria-live="polite" className="text-xs text-muted">
          {save === "saving" ? "Saving…" : save === "saved" ? "All changes saved." : save === "error" ? "Some changes couldn't be saved. Check your connection; they'll be retried when you change them again." : ""}
        </p>
        {finished && day.status === "issued" ? (
          <Card as="section" aria-labelledby="record-session">
            <h2 id="record-session" className="text-base font-semibold text-primary">
              Record this session
            </h2>
            {result && "error" in result ? (
              <p role="alert" className="mt-2 text-sm text-danger">{result.error}</p>
            ) : result && result.status === "incomplete" ? (
              <p role="alert" className="mt-2 text-sm text-danger">A few activities aren&rsquo;t saved yet ({result.missing.length}). Go back through the steps, finish them, then try again.</p>
            ) : result && result.status === "completed" ? (
              <div className="mt-2 space-y-2 text-sm text-secondary" role="status">
                <p className="font-medium text-primary">Session recorded.</p>
                {result.demonstrated?.length ? <p>Demonstrated: {result.demonstrated.map(titleOf).join(", ")}. The next lessons that depend on it are unlocked.</p> : null}
                {result.reviews?.length ? <p>Reviews: {result.reviews.filter((review) => review.recalled).length} of {result.reviews.length} recalled. Each one is scheduled again from today.</p> : null}
                {!result.demonstrated?.length ? <p>Completion is saved. If a lesson&rsquo;s check didn&rsquo;t show your understanding yet, your next session starts with a short practice-again step.</p> : null}
                <Button variant="primary" onClick={() => void onCompleted()}>
                  Back to Today
                </Button>
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm text-secondary">The server checks every activity, then records the session. Time spent doesn&rsquo;t count; the activities do.</p>
                <Button className="mt-3" variant="accent" onClick={() => void complete()}>
                  Record session
                </Button>
              </>
            )}
          </Card>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {goal ? (
        <Card tone="highlight">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Your goal</p>
          <p className="mt-1 text-base text-primary">{goal}</p>
        </Card>
      ) : null}

      {composition?.missed ? (
        <Card>
          <p className="flex gap-2 text-sm text-primary">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            You didn&rsquo;t open a session on this day. Missed days aren&rsquo;t made up one by one: today&rsquo;s session continues where you stopped, and nothing you earned is lost.
          </p>
          <ButtonLink className="mt-3" href="/app/today" variant="secondary">Go to today</ButtonLink>
        </Card>
      ) : null}

      {composition?.caughtUp ? (
        <Card>
          <p className="text-sm text-primary">
            {composition.roadmapComplete
              ? "You've finished every lesson on your roadmap. Reviews come back on your study days when they're due, and everything you earned stays."
              : composition.freeDay
                ? "Today is a free day on your roadmap, and you're on track. Rest, or look back at your journal."
                : "You're all caught up: nothing new is ready and no reviews are due today. Come back on your next study day."}
          </p>
        </Card>
      ) : null}

      {day.status === "none" && !composition ? (
        <Card>
          <p className="text-sm text-primary">
            {day.session.state === "rest_day" ? "Today isn't one of your study days. Rest, or look back at your journal." : day.session.state === "before_start" ? "Your plan hasn't started yet." : day.session.state === "after_end" ? "Your plan's dates have ended. Build a new plan to keep going; your history stays." : "There's no session to play for this day."}
          </p>
          {day.session.nextSession ? <p className="mt-2 text-sm text-secondary">Next session: {day.session.nextSession.date}.</p> : null}
        </Card>
      ) : null}

      {day.script && sessionId ? (
        <Card as="section" aria-labelledby="today-session">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={day.status === "completed" ? "success" : "accent"}>{day.status === "completed" ? "Completed" : "Ready"}</Badge>
            <span className="text-sm text-muted">About {day.script.minutes} min of activities today · {day.session.date}</span>
          </div>
          <h2 id="today-session" className="mt-3 text-xl font-semibold text-primary">
            {day.script.title}
          </h2>
          {composition ? (
            <ul className="m-0 list-none p-0 mt-3 space-y-2 text-sm text-secondary">
              {composition.resumed ? (
                <li className="flex gap-2">
                  <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>You started this session on {composition.resumed.from}. It continues today with your saved answers, so nothing you did is lost.</span>
                </li>
              ) : null}
              {composition.dayKind === "catch_up" ? (
                <li className="flex gap-2">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>A catch-up session: your roadmap left today free, but some work is still waiting, so it moves here.</span>
                </li>
              ) : null}
              {composition.recall.length ? (
                <li className="flex gap-2">
                  <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>
                    Starts with recall: {composition.recall.map((item) => `${item.title}${item.kind === "last_lesson" ? " (your last lesson)" : item.overdueDays ? ` (${item.overdueDays} ${item.overdueDays === 1 ? "day" : "days"} overdue)` : ""}`).join("; ")}.
                    {composition.deferredReviews ? ` ${composition.deferredReviews} more ${composition.deferredReviews === 1 ? "review moves" : "reviews move"} to your next session.` : ""}
                  </span>
                </li>
              ) : null}
              {composition.remediation ? (
                <li className="flex gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>Practise again: {composition.remediation.title} (attempt {composition.remediation.attempt}), with questions you haven&rsquo;t seen.</span>
                </li>
              ) : null}
              {composition.locked.map((entry) => (
                <li key={entry.skillId} className="flex gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <span>
                    {entry.title} unlocks after you demonstrate {entry.lockedBy.map((item) => item.title).join(", ")}.
                  </span>
                </li>
              ))}
              {composition.behindDays ? (
                <li className="flex gap-2">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <span>About {composition.behindDays} study {composition.behindDays === 1 ? "day" : "days"} behind your roadmap. That&rsquo;s fine: this session continues where you stopped.</span>
                </li>
              ) : null}
              {composition.plannedEndDate && composition.projectedEndDate && composition.projectedEndDate !== composition.plannedEndDate ? (
                <li className="flex gap-2">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <span>
                    At one session per study day you&rsquo;d finish around {composition.projectedEndDate} (your initial roadmap ends {composition.plannedEndDate}). <Link href="/app/journey">See your updated schedule</Link>
                  </span>
                </li>
              ) : null}
              {composition.checkNextSession?.length ? (
                <li className="flex gap-2">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <span>Today&rsquo;s practice fills the session, so the check on {composition.checkNextSession.map((item) => item.title).join(", ")} opens your next session.</span>
                </li>
              ) : null}
            </ul>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="accent" size="lg" onClick={() => setPlaying(true)}>
              {day.status === "completed" ? "Look back at today's session" : composition?.resumed || (state && (Object.keys(state.recall ?? {}).length || Object.keys(state.texts).length || Object.keys(state.ticks).length)) ? "Resume this session" : "Start today's session"}
            </Button>
          </div>
        </Card>
      ) : null}

      {day.session.milestones.length ? (
        <Card as="section" aria-labelledby="milestones">
          <h2 id="milestones" className="text-base font-semibold text-primary">
            Coming up
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-secondary">
            {day.session.milestones.map((milestone) => (
              <li key={milestone.month}>
                Month {milestone.month + 1} milestone, by {milestone.date}: {milestone.milestone}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            <Link href="/app/journey">See your whole journey</Link>
          </p>
        </Card>
      ) : null}
    </div>
  );
}
