"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, CheckCircle2, Clock, Info, Lightbulb, ShieldCheck } from "lucide-react";
import type { CheckResult, Illustration } from "lib/learning/content/model";
import { blockStatus, explanationKey, initialPlayerState, stepDone, summarize, type PlayerBlock, type PlayerScript, type PlayerState, type RecallState } from "lib/learning/microlearning/player";
import { SESSION_STAGES, stageLabels } from "lib/learning/microlearning/sessions";
import { Badge, Button, Card, Checkbox, ProgressBar } from "@/components/ui";

/**
 * Universal lesson player (Phase 01D): plays any PlayerScript (one lesson or
 * a day's session) through Learn → Practice → Recall → Reflect. Mobile-first.
 * Continue unlocks when the step's activities are done, never on a timer.
 * Progress is the caller's: held in memory or this tab's storage, never sent
 * to the server, and labelled as an unsaved preview.
 */
export interface LessonPlayerProps {
  script: PlayerScript;
  state?: PlayerState;
  onStateChange: (state: PlayerState) => void;
  /** Where "finish" and "exit" go. */
  exit?: { label: string; onExit: () => void };
  /** Heading level for the player's title (the page may already have an h1). */
  headingLevel?: 1 | 2;
  /**
   * Saved sessions (Part B): answers are graded by the learner's own session API and the
   * caller saves evidence as state changes. Without it, the player is an unsaved preview.
   */
  server?: PlayerServer;
}

export type CheckPost = (body: { lessonId: string; version: string; checkId: string; optionId: string; attempt: number; blockId: string }) => Promise<{ ok: true; data: CheckResult } | { ok: false; message: string }>;
export type RecallPost = (body: { blockId: string; optionId: string }) => Promise<{ ok: true; data: RecallState } | { ok: false; message: string }>;
export interface PlayerServer {
  check: CheckPost;
  recall: RecallPost;
}

const Mode = createContext<{ saved: boolean; check: CheckPost; recall?: RecallPost }>({ saved: false, check: (body) => postCheck(body) });

type PreviewCheckPost = (body: { lessonId: string; version: string; checkId: string; optionId: string; attempt: number }) => Promise<{ ok: true; data: CheckResult } | { ok: false; message: string }>;

const postCheck: PreviewCheckPost = async ({ lessonId, version, checkId, optionId, attempt }) => {
  try {
    const response = await fetch("/api/lessons/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId, version, checkId, optionId, attempt }) });
    const json = (await response.json()) as { ok: true; data: CheckResult } | { ok: false; message: string };
    return json;
  } catch {
    return { ok: false, message: "We couldn't check your answer. Check your connection and try again." };
  }
};

export function LessonPlayer(props: LessonPlayerProps) {
  const { server } = props;
  return (
    <Mode.Provider value={server ? { saved: true, check: server.check, recall: server.recall } : { saved: false, check: (body) => postCheck(body) }}>
      <PlayerBody {...props} />
    </Mode.Provider>
  );
}

function PlayerBody({ script, state: given, onStateChange, exit, headingLevel = 2 }: LessonPlayerProps) {
  const { saved } = useContext(Mode);
  const state = given && given.scriptId === script.id ? given : initialPlayerState(script);
  const [showTime, setShowTime] = useState(true);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const set = (patch: Partial<PlayerState>) => onStateChange({ ...state, ...patch });
  const total = script.steps.length;
  const current = state.step >= 0 && state.step < total ? script.steps[state.step] : null;
  const Heading = headingLevel === 1 ? "h1" : "h2";

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [state.step]);

  const go = (step: number) => set({ step: Math.max(-1, Math.min(total, step)) });

  if (state.step < 0) {
    const resumed = Object.keys(state.checks).length + Object.keys(state.ticks).length + Object.keys(state.texts).length + Object.keys(state.cards).length > 0;
    return (
      <div data-testid="player" data-step="intro" className="space-y-6">
        <PreviewNote />
        <div>
          <Badge tone="accent">{script.kind === "session" ? "Session" : "Lesson"}</Badge>
          <Heading ref={headingRef} tabIndex={-1} className="mt-3 font-serif text-3xl text-primary focus:outline-none sm:text-4xl">
            {script.title}
          </Heading>
          <p className="mt-3 text-base leading-relaxed text-secondary">{script.description}</p>
        </div>
        {script.objectives.length ? (
          <Card>
            <h3 className="text-sm font-semibold text-primary">You&rsquo;ll be able to</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-secondary">
              {script.objectives.map((objective) => (
                <li key={objective}>{objective}</li>
              ))}
            </ul>
          </Card>
        ) : null}
        <StagePlan script={script} />
        {script.notes.map((note) => (
          <p key={note} className="flex gap-2 rounded-xl border border-border bg-white px-4 py-3 text-sm text-primary">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            {note}
          </p>
        ))}
        <div className="flex flex-wrap gap-3">
          <Button variant="accent" size="lg" onClick={() => go(resumed ? firstIncomplete(script, state) : 0)}>
            {resumed ? "Resume" : script.kind === "session" ? "Start the session" : "Start the lesson"}
          </Button>
          {exit ? (
            <Button variant="secondary" size="lg" onClick={exit.onExit}>
              {exit.label}
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  if (!current) {
    const summary = summarize(script, state);
    return (
      <div data-testid="player" data-step="complete" className="space-y-6">
        <PreviewNote />
        <div>
          <Badge tone="accent">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {script.kind === "session" ? "Session complete" : "Lesson complete"}
          </Badge>
          <Heading ref={headingRef} tabIndex={-1} className="mt-3 font-serif text-3xl text-primary focus:outline-none">
            Well done: {script.title}
          </Heading>
          <p className="mt-3 text-sm text-secondary">
            {saved
              ? "You've done every activity. Your answers are saved; finishing records the session, and the server decides what you've demonstrated."
              : "You completed every activity. This is an unsaved preview, so this result isn’t stored and won’t appear in your progress."}
          </p>
        </div>
        <Card>
          <h3 className="text-sm font-semibold text-primary">What you did</h3>
          <ul className="mt-2 space-y-1 text-sm text-secondary">
            <li>
              {summary.steps} {summary.steps === 1 ? "step" : "steps"} worked through: {script.stages.map((entry) => stageLabels[entry.stage]).join(", ")}.
            </li>
            {summary.written ? <li>{summary.written === 1 ? "1 written answer" : `${summary.written} written answers`}, {saved ? "saved to your journal" : "kept in this tab only"}.</li> : null}
            {summary.checks ? (
              <li>
                Knowledge checks: {summary.correctFirstTime} of {summary.checks} right first time{summary.explained ? `, ${summary.explained} explained after two tries` : ""}.
              </li>
            ) : null}
            {summary.exercises ? <li>Exercises: {summary.exercises} done and self-checked against their criteria.</li> : null}
            {summary.cards ? (
              <li>
                Recall: {summary.cardsRecalled} of {summary.cards} cards remembered. Cards marked &ldquo;not yet&rdquo; come back in your spaced reviews.
              </li>
            ) : null}
            {summary.unavailable ? <li>{summary.unavailable} outline {summary.unavailable === 1 ? "topic wasn't" : "topics weren't"} playable yet, so {summary.unavailable === 1 ? "it isn't" : "they aren't"} counted as learned.</li> : null}
          </ul>
        </Card>
        {script.summary.length ? (
          <Card>
            <h3 className="text-sm font-semibold text-primary">Key points</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-secondary">
              {script.summary.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </Card>
        ) : null}
        <Card>
          <h3 className="text-sm font-semibold text-primary">You&rsquo;ve really finished when</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-secondary">
            {script.completion.map((criterion) => (
              <li key={criterion}>{criterion}</li>
            ))}
          </ul>
        </Card>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => go(0)}>
            Go through it again
          </Button>
          {exit ? (
            <Button variant="primary" onClick={exit.onExit}>
              {exit.label}
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const done = stepDone(current, state);
  const pending = current.blocks.map((block) => blockStatus(block, state)).filter((status) => !status.done && status.hint);
  return (
    <div data-testid="player" data-step={current.id} data-stage={current.stage} className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-secondary">
          <span className="font-medium">
            Step {state.step + 1} of {total} · {stageLabels[current.stage]}
          </span>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-accent" checked={showTime} onChange={(event) => setShowTime(event.target.checked)} />
            Show time guidance
          </label>
        </div>
        <ProgressBar className="mt-2" label={`Step ${state.step + 1} of ${total}`} value={state.step + 1} max={total} />
        <ol className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0" aria-label="Session stages">
          {SESSION_STAGES.filter((stage) => script.steps.some((step) => step.stage === stage)).map((stage) => (
            <li key={stage}>
              <Badge tone={stage === current.stage ? "accent" : "outline"} aria-current={stage === current.stage ? "step" : undefined}>
                {stageLabels[stage]}
              </Badge>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <Heading ref={headingRef} tabIndex={-1} className="font-serif text-2xl text-primary focus:outline-none sm:text-3xl">
          {current.title}
        </Heading>
        {showTime && current.minutes > 0 ? (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted">
            <Clock className="h-4 w-4" aria-hidden="true" />
            About {current.minutes} min. A guide, not a timer: continue whenever you&rsquo;re done.
          </p>
        ) : null}
      </div>
      <div className="space-y-5">
        {current.blocks.map((block) => (
          <Block key={block.id} block={block} state={state} set={set} />
        ))}
      </div>
      {!done && pending.length ? (
        <p className="text-sm text-muted" id={`${current.id}-pending`}>
          To continue: {[...new Set(pending.map((status) => status.hint))].join(" ")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <Button variant="secondary" onClick={() => go(state.step - 1)}>
          Back
        </Button>
        <Button variant="primary" size="lg" disabled={!done} aria-describedby={!done && pending.length ? `${current.id}-pending` : undefined} onClick={() => go(state.step + 1)}>
          {state.step + 1 === total ? "Finish" : "Continue"}
        </Button>
      </div>
      {exit ? (
        <p className="text-sm">
          <button type="button" className="text-secondary underline underline-offset-2 hover:text-primary" onClick={exit.onExit}>
            Pause and {exit.label.toLowerCase()}
          </button>{" "}
          <span className="text-muted">{saved ? "(your answers are saved; come back to this session any time today)" : "(your answers stay in this tab until you reload or sign out)"}</span>
        </p>
      ) : null}
    </div>
  );
}

function firstIncomplete(script: PlayerScript, state: PlayerState): number {
  const index = script.steps.findIndex((step) => !stepDone(step, state));
  return index === -1 ? Math.max(0, Math.min(state.step, script.steps.length - 1)) : Math.min(index, Math.max(state.step, 0));
}

function PreviewNote() {
  const { saved } = useContext(Mode);
  if (saved) {
    return (
      <p role="note" className="flex gap-2 rounded-xl bg-tint px-4 py-3 text-sm text-primary">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>
          <span className="font-semibold">Saved to your account.</span> Your answers, work and reflections are private to you. Recall questions have one try each and are graded on the server.
        </span>
      </p>
    );
  }
  return (
    <p role="note" className="flex gap-2 rounded-xl bg-tint px-4 py-3 text-sm text-primary">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      <span>
        <span className="font-semibold">Unsaved preview.</span> Your answers and progress stay in this browser tab only. Nothing is saved to your account.
      </span>
    </p>
  );
}

function StagePlan({ script }: { script: PlayerScript }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-primary">About {script.minutes} minutes</h3>
      <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {script.stages.map((entry) => (
          <li key={entry.stage} className="rounded-xl border border-border bg-white px-3 py-2 text-sm">
            <span className="block font-semibold text-primary">{stageLabels[entry.stage]}</span>
            <span className="text-muted">{entry.minutes} min</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Blocks ──────────────────────────────────────────────────────────────

type SetState = (patch: Partial<PlayerState>) => void;

const ILLUSTRATION_LABELS: Record<Illustration, { text: string; detail: string }> = {
  fictional: { text: "Fictional example", detail: "the people, companies and details are invented" },
  hypothetical: { text: "Hypothetical claim", detail: "the figures and claims are invented for practice, not facts" },
};

/** Labels invented examples and claims so they're never read as real. */
function IllustrationLabel({ illustration }: { illustration?: Illustration }) {
  if (!illustration) return null;
  const label = ILLUSTRATION_LABELS[illustration];
  return (
    <span className="block">
      <Badge tone="outline" data-testid="illustration-label" data-illustration={illustration}>
        {label.text}
        <span className="sr-only">: {label.detail}</span>
      </Badge>
    </span>
  );
}

function Panel({ title, icon, tone = "plain", children }: { title?: string; icon?: ReactNode; tone?: "plain" | "tint"; children: ReactNode }) {
  return (
    <div className={tone === "tint" ? "rounded-2xl bg-tint p-4 sm:p-5" : "rounded-2xl border border-border bg-white p-4 sm:p-5"}>
      {title ? (
        <h3 className="flex items-center gap-2 text-base font-semibold text-primary">
          {icon}
          {title}
        </h3>
      ) : null}
      <div className={title ? "mt-3 space-y-3" : "space-y-3"}>{children}</div>
    </div>
  );
}

function Block({ block, state, set }: { block: PlayerBlock; state: PlayerState; set: SetState }) {
  const tick = (id: string, item: string, checked: boolean) => {
    const current = new Set(state.ticks[id] ?? []);
    if (checked) current.add(item);
    else current.delete(item);
    set({ ticks: { ...state.ticks, [id]: [...current] } });
  };
  const text = (id: string, value: string) => set({ texts: { ...state.texts, [id]: value } });

  switch (block.type) {
    case "text":
      return (
        <div className="space-y-3">
          <IllustrationLabel illustration={block.illustration} />
          {block.heading ? <h3 className="text-lg font-semibold text-primary">{block.heading}</h3> : null}
          {block.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-base leading-relaxed text-secondary">
              {paragraph}
            </p>
          ))}
        </div>
      );
    case "worked_example":
      return (
        <Panel title={`Example: ${block.title}`} icon={<Lightbulb className="h-5 w-5 text-accent" aria-hidden="true" />}>
          <IllustrationLabel illustration={block.illustration} />
          <p className="text-sm leading-relaxed text-secondary">{block.scenario}</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-secondary">
            {block.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="text-sm font-medium text-primary">{block.takeaway}</p>
        </Panel>
      );
    case "code":
      return (
        <figure>
          <pre className="overflow-x-auto rounded-xl bg-primary p-4 text-sm text-white">
            <code>{block.code}</code>
          </pre>
          <figcaption className="mt-2 text-sm text-muted">
            {block.caption} ({block.language})
          </figcaption>
        </figure>
      );
    case "callout": {
      const callout = (
        <p className="flex gap-2 rounded-xl border border-border bg-white px-4 py-3 text-sm text-primary">
          {block.tone === "safety" ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" /> : <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />}
          <span>
            <span className="font-semibold">{block.tone === "safety" ? "Safety: " : "Tip: "}</span>
            {block.text}
          </span>
        </p>
      );
      return block.illustration ? (
        <div className="space-y-2">
          <IllustrationLabel illustration={block.illustration} />
          {callout}
        </div>
      ) : (
        callout
      );
    }
    case "summary":
      return (
        <Panel title={block.title} icon={<BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />}>
          <ul className="list-disc space-y-1 pl-5 text-sm text-secondary">
            {block.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </Panel>
      );
    case "exercise":
      return (
        <Panel title={`Exercise: ${block.title}`}>
          <IllustrationLabel illustration={block.illustration} />
          <p className="text-sm leading-relaxed text-secondary">{block.instructions}</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-secondary">
            {block.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <fieldset className="space-y-2 rounded-xl bg-tint p-3">
            <legend className="text-sm font-semibold text-primary">When you&rsquo;re done, tick each criterion you met</legend>
            {block.criteria.map((criterion, index) => (
              <Checkbox key={criterion} id={`${block.id}-c${index}`} label={criterion} checked={(state.ticks[block.id] ?? []).includes(criterion)} onChange={(event) => tick(block.id, criterion, event.target.checked)} />
            ))}
          </fieldset>
        </Panel>
      );
    case "checklist":
      return (
        <Panel title={block.title}>
          <fieldset className="space-y-2">
            <legend className="text-sm text-secondary">Tick each item once you&rsquo;ve honestly checked it.</legend>
            {block.items.map((item, index) => (
              <Checkbox key={item} id={`${block.id}-i${index}`} label={item} checked={(state.ticks[block.id] ?? []).includes(item)} onChange={(event) => tick(block.id, item, event.target.checked)} />
            ))}
          </fieldset>
        </Panel>
      );
    case "knowledge_check":
      return <KnowledgeCheck block={block} state={state} set={set} />;
    case "flashcards":
      return <Flashcards block={block} state={state} set={set} />;
    case "reflection":
    case "self_recall":
      return (
        <Panel title={block.type === "reflection" ? "Reflection" : `Recall: ${block.title}`}>
          <WrittenAnswer id={block.id} label={block.prompt} minLength={block.minLength} value={state.texts[block.id] ?? ""} onChange={(value) => text(block.id, value)} />
        </Panel>
      );
    case "project":
      return (
        <Panel title={block.part ? `${block.title} (part ${block.part.index} of ${block.part.of})` : block.title}>
          <p className="text-sm leading-relaxed text-secondary">{block.brief}</p>
          <p className="text-sm text-muted">{block.tailoring}</p>
          <div>
            <h4 className="text-sm font-semibold text-primary">Deliverables</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-secondary">
              {block.requirements.map((requirement) => (
                <li key={requirement}>{requirement}</li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-secondary">
            <span className="font-semibold text-primary">Done when:</span> {block.completion.join("; ")}.
          </p>
          <WrittenAnswer id={block.id} label="What did you do on the project today?" minLength={20} value={state.texts[block.id] ?? ""} onChange={(value) => text(block.id, value)} />
        </Panel>
      );
    case "recall_check":
      return <RecallQuestion block={block} state={state} set={set} />;
    case "explanation":
      return (
        <Panel title={block.title} icon={<BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />}>
          <p className="text-sm text-secondary">Explain the work you just did in your own words. It goes into your private learning journal, and it&rsquo;s part of showing you understood the lesson (self-assessed, not graded).</p>
          {block.prompts.map((prompt) => {
            const key = explanationKey(block.id, prompt.id);
            return <WrittenAnswer key={key} id={key} label={prompt.prompt} minLength={prompt.minLength} maxLength={1000} value={state.texts[key] ?? ""} onChange={(value) => text(key, value)} />;
          })}
        </Panel>
      );
    case "unavailable":
      return (
        <Panel tone="tint" title={block.title}>
          <Badge tone="outline">Outline: lesson not written yet</Badge>
          <p className="text-sm text-secondary">{block.reason}</p>
          {block.objectives.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-secondary">
              {block.objectives.map((objective) => (
                <li key={objective}>{objective}</li>
              ))}
            </ul>
          ) : null}
        </Panel>
      );
  }
}

function WrittenAnswer({ id, label, minLength, value, onChange, maxLength = 2000 }: { id: string; label: string; minLength: number; value: string; onChange: (value: string) => void; maxLength?: number }) {
  const { saved } = useContext(Mode);
  const length = value.trim().length;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-primary">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        value={value}
        maxLength={maxLength}
        aria-describedby={`${id}-count`}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-border bg-white px-3 py-2 text-base text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
      />
      <p id={`${id}-count`} className="mt-1 text-xs text-muted">
        {length >= minLength ? "Enough to continue." : `${length} of at least ${minLength} characters.`} {saved ? "Saved to your account as you write." : "Stays in this tab; not saved."}
      </p>
    </div>
  );
}

function KnowledgeCheck({ block, state, set }: { block: Extract<PlayerBlock, { type: "knowledge_check" }>; state: PlayerState; set: SetState }) {
  const check = state.checks[block.id] ?? { attempts: 0, correct: false, revealed: false };
  const [choice, setChoice] = useState<string | undefined>(check.selected);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = check.correct || check.revealed;
  const mode = useContext(Mode);

  const submit = async () => {
    if (!choice || locked) return;
    setBusy(true);
    setError(null);
    const attempt = check.attempts + 1;
    const result = await mode.check({ lessonId: block.lessonId, version: block.lessonVersion, checkId: block.checkId, optionId: choice, attempt, blockId: block.id });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    const { data } = result;
    set({ checks: { ...state.checks, [block.id]: { selected: choice, attempts: attempt, correct: data.correct, revealed: Boolean(data.correctOptionId) && !data.correct, feedback: data.feedback, explanation: data.explanation, correctOptionId: data.correctOptionId } } });
  };

  return (
    <fieldset className="rounded-2xl border border-border bg-white p-4 sm:p-5" data-testid="knowledge-check">
      <legend className="sr-only">Knowledge check</legend>
      {block.illustration ? (
        <div className="mb-2">
          <IllustrationLabel illustration={block.illustration} />
        </div>
      ) : null}
      <p className="text-base font-semibold text-primary">{block.question}</p>
      <div className="mt-3 space-y-2">
        {block.options.map((option) => {
          const right = check.correctOptionId === option.id;
          return (
            <label
              key={option.id}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-sm ${right ? "border-accent bg-tint" : choice === option.id ? "border-primary" : "border-border"} ${locked ? "cursor-default" : ""}`}
            >
              <input type="radio" name={block.id} value={option.id} className="mt-0.5 h-4 w-4 accent-accent" checked={choice === option.id} disabled={locked} onChange={() => setChoice(option.id)} />
              <span className="text-primary">
                {option.text}
                {right ? <span className="ml-2 font-semibold text-accent">(right answer)</span> : null}
              </span>
            </label>
          );
        })}
      </div>
      {!locked ? (
        <div className="mt-3">
          <Button variant="secondary" size="sm" disabled={!choice || busy} onClick={submit}>
            {busy ? "Checking…" : check.attempts ? "Try again" : "Check answer"}
          </Button>
        </div>
      ) : null}
      <div role="status" aria-live="polite" className="mt-3 space-y-2 text-sm">
        {error ? <p className="font-medium text-danger">{error}</p> : null}
        {check.feedback ? (
          <p className={check.correct ? "font-medium text-primary" : "text-secondary"}>
            {/^(Right|Correct|Not quite|Wrong)\b/i.test(check.feedback) ? null : <span className="font-semibold">{check.correct ? "Right. " : "Not quite. "}</span>}
            {check.feedback}
          </p>
        ) : null}
        {check.explanation ? <p className="text-secondary">{check.explanation}</p> : null}
        {!locked && check.attempts ? <p className="text-muted">Choose another answer and try again.</p> : null}
      </div>
    </fieldset>
  );
}

function Flashcards({ block, state, set }: { block: Extract<PlayerBlock, { type: "flashcards" }>; state: PlayerState; set: SetState }) {
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const ratings = state.cards[block.id] ?? {};
  const rate = (cardId: string, rating: "again" | "got_it") => set({ cards: { ...state.cards, [block.id]: { ...ratings, [cardId]: rating } } });
  return (
    <Panel title={`Recall: ${block.title}`}>
      <p className="text-sm text-secondary">Answer each prompt in your head first, then reveal the answer and rate yourself honestly.</p>
      <ul className="space-y-3">
        {block.cards.map((card) => (
          <li key={card.id} className="rounded-xl border border-border p-3" data-testid="flashcard">
            <p className="text-sm font-medium text-primary">{card.prompt}</p>
            {shown[card.id] || ratings[card.id] ? (
              <>
                <p className="mt-2 text-sm text-secondary">{card.answer}</p>
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={`Rate: ${card.prompt}`}>
                  <Button size="sm" variant={ratings[card.id] === "got_it" ? "primary" : "secondary"} aria-pressed={ratings[card.id] === "got_it"} onClick={() => rate(card.id, "got_it")}>
                    I remembered
                  </Button>
                  <Button size="sm" variant={ratings[card.id] === "again" ? "primary" : "secondary"} aria-pressed={ratings[card.id] === "again"} onClick={() => rate(card.id, "again")}>
                    Not yet
                  </Button>
                </div>
              </>
            ) : (
              <Button className="mt-2" size="sm" variant="ghost" onClick={() => setShown((current) => ({ ...current, [card.id]: true }))}>
                Show answer
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** A server-graded recall question: one try, then the answer and explanation (Part B). */
function RecallQuestion({ block, state, set }: { block: Extract<PlayerBlock, { type: "recall_check" }>; state: PlayerState; set: SetState }) {
  const mode = useContext(Mode);
  const answered = state.recall?.[block.id];
  const [choice, setChoice] = useState<string | undefined>(answered?.optionId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!choice || answered || !mode.recall) return;
    setBusy(true);
    setError(null);
    const result = await mode.recall({ blockId: block.id, optionId: choice });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    set({ recall: { ...(state.recall ?? {}), [block.id]: result.data } });
  };

  return (
    <fieldset className="rounded-2xl border border-border bg-white p-4 sm:p-5" data-testid="recall-check">
      <legend className="sr-only">Recall question</legend>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Badge tone="outline">{block.purpose === "mastery" ? "Understanding check" : "Recall"}</Badge>
        <span className="text-xs text-muted">{block.context}</span>
      </div>
      {!block.fresh ? <p className="mb-2 text-xs text-muted">You&rsquo;ve seen this question before. It&rsquo;s good practice, but it doesn&rsquo;t count as new evidence.</p> : null}
      <p className="text-base font-semibold text-primary">{block.question}</p>
      <div className="mt-3 space-y-2">
        {block.options.map((option) => {
          const right = answered?.correctOptionId === option.id;
          return (
            <label key={option.id} className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 text-sm ${right ? "border-accent bg-tint" : choice === option.id ? "border-primary" : "border-border"} ${answered ? "cursor-default" : "cursor-pointer"}`}>
              <input type="radio" name={block.id} value={option.id} className="mt-0.5 h-4 w-4 accent-accent" checked={choice === option.id} disabled={Boolean(answered)} onChange={() => setChoice(option.id)} />
              <span className="text-primary">
                {option.text}
                {right ? <span className="ml-2 font-semibold text-accent">(right answer)</span> : null}
              </span>
            </label>
          );
        })}
      </div>
      {!answered ? (
        <div className="mt-3">
          <p className="mb-2 text-xs text-muted">Answer from memory. You get one try.</p>
          <Button variant="secondary" size="sm" disabled={!choice || busy || !mode.recall} onClick={submit}>
            {busy ? "Checking…" : "Submit answer"}
          </Button>
        </div>
      ) : null}
      <div role="status" aria-live="polite" className="mt-3 space-y-2 text-sm">
        {error ? <p className="font-medium text-danger">{error}</p> : null}
        {answered ? <p className="font-medium text-primary">{answered.correct ? "Right." : "Not this time."}</p> : null}
        {answered?.explanation ? <p className="text-secondary">{answered.explanation}</p> : null}
      </div>
    </fieldset>
  );
}
