"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { BookOpen, CalendarDays, CheckCircle2, ClipboardList, Flag, Info, Lightbulb, RefreshCw, ShieldCheck } from "lucide-react";
import { sessionForLegacyMinutes } from "lib/learning/microlearning/sessions";
import type { Track } from "lib/learning/catalog";
import type { FitOption, NoFit, Plan, PlanDay, PlanMonth, PlanTask, PlannedSkill, TaskKind } from "lib/learning/curriculum/types";
import { stepErrors, type OnboardingAnswers, type StepErrors } from "lib/learning/onboarding/answers";
import { formatHours } from "lib/learning/onboarding/schedule";
import { Badge, Button, Card } from "@/components/ui";
import { DurationStep, formatDate, ScheduleStep } from "./ProfileSteps";

const KIND_LABEL: Record<TaskKind, string> = {
  lesson: "Lesson",
  practice: "Practice",
  review_lesson: "Review",
  refresher: "Refresher",
  spaced_review: "Spaced review",
  project: "Project",
  capstone: "Capstone",
  milestone_check: "Check-in",
  reflection: "Reflection",
};

const TREATMENT_LABEL: Record<PlannedSkill["treatment"], string> = {
  full: "Full lesson and practice",
  review: "Shorter review and practice",
  refresher: "Short refresher",
};

const WEEKDAY_SHORT: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

const hours = (minutes: number) => formatHours(Math.round((minutes / 60) * 2) / 2);
const shortDate = (iso: string) => formatDate(iso).replace(/, \d{4}$/, "");

/** The schedule fields the learner can revise from the plan. */
export type SchedulePatch = Pick<OnboardingAnswers, "durationMonths" | "sessionMinutes" | "studyDays" | "startDate" | "timeZone">;

interface PlanViewProps {
  track: Track;
  answers: OnboardingAnswers;
  bounds: (timeZone: string) => { min: string; max: string };
  state: { status: "loading" } | { status: "error"; message: string } | { status: "plan"; plan: Plan } | { status: "no_fit"; noFit: NoFit };
  onRegenerate: (patch: Partial<SchedulePatch>, scope: "full" | "core") => void;
  /** Opens the Today workspace for this plan. */
  onOpenToday: () => void;
  /** Downloads the PDF roadmap; resolves to an error message or null. */
  onDownloadPdf: () => Promise<string | null>;
  onBackToPlacement: () => void;
  onRetake: () => void;
  onStartOver: () => void;
  /**
   * Part B: saves this plan to the signed-in learner's account. Absent for guests. Resolves to
   * "saved", "not_ready" (saving isn't switched on) or an error message.
   */
  onSave?: (learningGoal: string | null) => Promise<{ status: "saved" } | { status: "not_ready" } | { status: "error"; message: string }>;
}

function Section({ id, title, icon, children }: { id: string; title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <Card as="section" aria-labelledby={id}>
      <div className="flex items-center gap-2">
        {icon}
        <h2 id={id} className="text-base font-semibold text-primary">
          {title}
        </h2>
      </div>
      <div className="mt-4">{children}</div>
    </Card>
  );
}

function TaskRow({ task }: { task: PlanTask }) {
  // The badge already names the kind of task, so the title drops its "Learn:"-style prefix.
  const base = task.title.replace(/^(Learn|Practice|Review|Refresher|Spaced review|Project|Reflection): /, "");
  const title = task.part ? `${base} (part ${task.part.index} of ${task.part.of})` : base;
  return (
    <li className="flex flex-col gap-1 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-primary">
        <Badge tone={task.kind === "lesson" || task.kind === "review_lesson" || task.kind === "refresher" ? "accent" : "neutral"}>{KIND_LABEL[task.kind]}</Badge>
        {task.content.status === "authored" && task.content.href ? (
          <Link href={task.content.href} className="font-medium text-primary underline decoration-border underline-offset-2 hover:decoration-accent">
            {title}
          </Link>
        ) : (
          <span className="font-medium">{title}</span>
        )}
        {task.content.status === "outline" ? <Badge tone="outline">Outline: lesson not written yet</Badge> : null}
      </span>
      <span className="shrink-0 text-xs font-medium text-secondary">{task.minutes} min</span>
    </li>
  );
}

function DayList({ days }: { days: PlanDay[] }) {
  if (!days.length) return <p className="text-sm text-secondary">No study days this week.</p>;
  return (
    <ol className="m-0 list-none space-y-3 p-0">
      {days.map((day) => (
        <li key={day.date} className="rounded-xl border border-border bg-white px-4 py-3">
          <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold text-primary">
            <span>
              {WEEKDAY_SHORT[day.weekday]} {shortDate(day.date)}
            </span>
            <span className="text-xs font-medium text-secondary">{day.buffer ? "Buffer day" : `${day.minutes} min`}</span>
          </p>
          {day.buffer ? (
            <p className="mt-1 text-sm text-secondary">Nothing scheduled: catch up, rest, or repeat an exercise on your own work.</p>
          ) : (
            <ul className="m-0 mt-1 list-none divide-y divide-border p-0">
              {day.tasks.map((task) => (
                <TaskRow key={task.id} task={task} />
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

/** A <details> that renders its body only once opened, so long plans stay light. */
function Expandable({ summary, defaultOpen = false, children, className }: { summary: ReactNode; defaultOpen?: boolean; children: () => ReactNode; className?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details open={defaultOpen} className={className} onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer list-item rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-functional">{summary}</summary>
      {open ? children() : null}
    </details>
  );
}

function MonthBlock({ month, plan, defaultOpen }: { month: PlanMonth; plan: Plan; defaultOpen: boolean }) {
  const project = plan.projects.find((entry) => entry.month === month.index);
  return (
    <Expandable
      defaultOpen={defaultOpen}
      className="rounded-2xl border border-border bg-white p-4 sm:p-5"
      summary={
        <span className="inline-flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-semibold text-primary">
            Month {month.index + 1}: {month.milestone}
          </span>
          <span className="text-xs text-secondary">
            {shortDate(month.startDate)} – {shortDate(month.endDate)} · {hours(month.minutes)}
          </span>
        </span>
      }
    >
      {() => (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-secondary">
            <span className="font-semibold text-primary">Milestone: </span>
            {month.objective}
          </p>
          <div>
            <p className="text-sm font-semibold text-primary">You&rsquo;ve reached it when:</p>
            <ul className="mt-1 space-y-1 pl-5 text-sm text-secondary">
              {month.completion.map((criterion) => (
                <li key={criterion}>{criterion}</li>
              ))}
            </ul>
          </div>
          {project ? (
            <p className="text-sm text-secondary">
              <span className="font-semibold text-primary">{project.kind === "capstone" ? "Capstone" : "Project"}: </span>
              {project.title.replace(/^Capstone: /, "")}
            </p>
          ) : null}
          <div className="space-y-3">
            {month.weeks.map((week, index) => (
              <Expandable
                key={week.index}
                defaultOpen={defaultOpen && index === 0}
                className="rounded-xl bg-subtle px-4 py-3"
                summary={
                  <span className="inline-flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-semibold text-primary">Week {week.index}</span>
                    <span className="text-xs text-secondary">
                      {shortDate(week.startDate)} – {shortDate(week.endDate)} · {week.minutes} min
                    </span>
                  </span>
                }
              >
                {() => (
                  <div className="mt-3 space-y-3">
                    <p className="text-sm text-primary">{week.objective}</p>
                    <DayList days={week.days} />
                  </div>
                )}
              </Expandable>
            ))}
          </div>
        </div>
      )}
    </Expandable>
  );
}

/** Revising the schedule always asks for the full plan again; if it still doesn't fit, the learner gets the options. */
function RevisePanel({ track, answers, bounds, onRegenerate }: Pick<PlanViewProps, "track" | "answers" | "bounds" | "onRegenerate">) {
  const [draft, setDraft] = useState<Partial<SchedulePatch>>({});
  const [showErrors, setShowErrors] = useState(false);
  const merged = { ...answers, ...draft };
  const range = bounds(merged.timeZone);
  const errors: StepErrors = showErrors ? { ...stepErrors("duration", merged, track), ...stepErrors("schedule", merged, track, range) } : {};
  const regenerate = () => {
    const all = { ...stepErrors("duration", merged, track), ...stepErrors("schedule", merged, track, range) };
    if (Object.keys(all).length) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    onRegenerate(draft, "full");
    setDraft({});
  };
  return (
    <Expandable
      className="rounded-2xl border border-border bg-white p-4 sm:p-5"
      summary={<span className="font-semibold text-primary">Change your schedule and regenerate</span>}
    >
      {() => (
        <div className="mt-6 space-y-8">
          <p className="text-sm text-secondary">Your placement stays the same. Only the schedule changes, and the plan is rebuilt from it.</p>
          <DurationStep answers={merged} track={track} errors={errors} update={(patch) => setDraft((current) => ({ ...current, ...patch }))} />
          <ScheduleStep answers={merged} track={track} errors={errors} update={(patch) => setDraft((current) => ({ ...current, ...patch }))} bounds={range} />
          {showErrors && Object.keys(errors).length ? (
            <p role="alert" className="text-sm font-medium text-danger">
              Please fix the highlighted fields.
            </p>
          ) : null}
          <Button variant="primary" onClick={regenerate}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Regenerate my plan
          </Button>
        </div>
      )}
    </Expandable>
  );
}

function optionPatch(option: FitOption): { patch: Partial<SchedulePatch>; scope?: "core" } {
  switch (option.kind) {
    case "reduce_scope":
      return { patch: {}, scope: "core" };
    case "more_minutes":
      return { patch: { sessionMinutes: option.sessionMinutes ?? sessionForLegacyMinutes(option.dailyMinutes ?? 30) } };
    case "more_days":
      return { patch: { studyDays: option.studyDays } };
    case "longer_duration":
      return { patch: { durationMonths: option.durationMonths } };
  }
}

function NoFitView({ noFit, props }: { noFit: NoFit; props: PlanViewProps }) {
  return (
    <div className="space-y-6" data-testid="plan-no-fit">
      <div className="flex flex-wrap gap-2">
        <Badge tone="accent">Unsaved preview</Badge>
        <Badge tone="outline">Plan doesn&rsquo;t fit yet</Badge>
      </div>
      <Card tone="dark" as="section" aria-labelledby="nofit-heading" padding="lg">
        <h2 id="nofit-heading" className="text-2xl font-semibold text-white">
          This plan doesn&rsquo;t fit your study time
        </h2>
        <p className="mt-3 text-sm leading-6 text-border">{noFit.message}</p>
      </Card>
      <Section id="options-heading" title="Choose how to make it fit" icon={<Lightbulb className="h-5 w-5 text-accent" aria-hidden="true" />}>
        {noFit.options.length ? (
          <ul className="m-0 list-none space-y-3 p-0">
            {noFit.options.map((option) => {
              const { patch, scope } = optionPatch(option);
              return (
                <li key={option.kind} className="flex flex-col gap-3 rounded-xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-primary">{option.label}</p>
                    <p className="mt-1 text-sm text-secondary">{option.detail}</p>
                    {option.kind === "reduce_scope" ? <p className="mt-1 text-xs text-secondary">Leaves out: {option.leftOut.map((skill) => skill.title).join("; ")}</p> : null}
                  </div>
                  <Button variant="secondary" size="sm" className="self-start sm:shrink-0 sm:self-center" onClick={() => props.onRegenerate(patch, scope ?? noFit.scope)}>
                    Use this
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-secondary">None of the quick fixes is enough on its own. Change several settings below.</p>
        )}
      </Section>
      <RevisePanel track={props.track} answers={props.answers} bounds={props.bounds} onRegenerate={props.onRegenerate} />
      <Footer props={props} />
    </div>
  );
}

function Footer({ props }: { props: PlanViewProps }) {
  return (
    <div className="flex flex-wrap gap-3 border-t border-border pt-6">
      <Button variant="secondary" onClick={props.onBackToPlacement}>
        Back to your placement
      </Button>
      <Button variant="ghost" onClick={props.onRetake}>
        Retake the placement check
      </Button>
      <Button variant="ghost" onClick={props.onStartOver}>
        Start over
      </Button>
    </div>
  );
}

function SavePlan({ onSave }: { onSave: NonNullable<PlanViewProps["onSave"]> }) {
  const [goal, setGoal] = useState("");
  const [state, setState] = useState<{ status: "idle" | "busy" | "saved" | "not_ready" } | { status: "error"; message: string }>({ status: "idle" });
  const save = async () => {
    setState({ status: "busy" });
    setState(await onSave(goal.trim() ? goal.trim() : null));
  };
  return (
    <Card as="section" aria-labelledby="save-plan">
      <h2 id="save-plan" className="text-base font-semibold text-primary">
        Save this plan
      </h2>
      {state.status === "saved" ? (
        <div role="status" className="mt-2 space-y-3 text-sm text-secondary">
          <p>Your plan is saved. Your sessions, reviews, progress and journal now live in your workspace.</p>
          <Link href="/app/today" className="font-medium">
            Go to Today
          </Link>
        </div>
      ) : state.status === "not_ready" ? (
        <p role="status" className="mt-2 text-sm text-secondary">
          Saving plans isn&rsquo;t switched on yet. Your preview still works: open Today or download the PDF below.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-secondary">Save it to your account so each day&rsquo;s session is built from what you&rsquo;ve actually done: recall first, practice where you need it, and new lessons when you&rsquo;re ready.</p>
          <label htmlFor="plan-goal" className="mt-3 block text-sm font-medium text-primary">
            Your goal (optional)
          </label>
          <input id="plan-goal" value={goal} maxLength={200} onChange={(event) => setGoal(event.target.value)} placeholder="For example: draft weekly updates faster, checked by me" className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-base text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30" />
          <p className="mt-1 text-xs text-muted">Up to 200 characters. Only you see it; it never changes what&rsquo;s taught.</p>
          <Button className="mt-3" variant="accent" disabled={state.status === "busy"} onClick={() => void save()}>
            {state.status === "busy" ? "Saving…" : "Save my plan"}
          </Button>
          {state.status === "error" ? (
            <p role="alert" className="mt-2 text-sm font-medium text-danger">
              {state.message}
            </p>
          ) : null}
        </>
      )}
    </Card>
  );
}

function TodayAndPdf({ props }: { props: PlanViewProps }) {
  const [pdf, setPdf] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const download = async () => {
    setPdf({ busy: true, error: null });
    setPdf({ busy: false, error: await props.onDownloadPdf() });
  };
  return (
    <Card as="section" aria-labelledby="start-learning">
      <h2 id="start-learning" className="text-base font-semibold text-primary">
        Start learning
      </h2>
      <p className="mt-2 text-sm text-secondary">Open today&rsquo;s session in the lesson player, or download this plan as a PDF roadmap. Both are previews: nothing is saved.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="accent" onClick={props.onOpenToday}>
          Open Today
        </Button>
        <Button variant="secondary" onClick={download} disabled={pdf.busy}>
          {pdf.busy ? "Preparing the PDF…" : "Download PDF roadmap"}
        </Button>
      </div>
      {pdf.error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {pdf.error}
        </p>
      ) : null}
    </Card>
  );
}

function PlanBody({ plan, props }: { plan: Plan; props: PlanViewProps }) {
  const authored = plan.skills.filter((skill) => skill.content.status === "authored");

  const statusLabel = plan.status === "fits" ? "Fits your time" : plan.status === "full" ? "Full plan" : "Focused plan";

  return (
    <div className="space-y-8" data-testid="plan-preview" data-status={plan.status} data-months={plan.months.length}>
      <div className="flex flex-wrap gap-2">
        <Badge tone="accent">Unsaved preview</Badge>
        <Badge tone="outline">Learning outline</Badge>
        <Badge tone="neutral">{statusLabel}</Badge>
      </div>

      <Card tone="dark" as="section" aria-labelledby="plan-heading" padding="lg">
        <p className="text-sm font-medium text-border">{plan.trackName}</p>
        <h2 id="plan-heading" className="mt-2 text-2xl font-semibold text-white">
          Your {plan.durationMonths}-month plan
        </h2>
        <dl className="m-0 mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-border">Dates</dt>
            <dd className="m-0 mt-1 font-semibold text-white">
              {formatDate(plan.startDate)} to {formatDate(plan.endDate)}
            </dd>
          </div>
          {plan.session ? (
            <div>
              <dt className="text-border">Each study day</dt>
              <dd className="m-0 mt-1 font-semibold text-white">
                {plan.session.minutes}-minute {plan.session.name}
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="text-border">Each week</dt>
            <dd className="m-0 mt-1 font-semibold text-white">{hours(plan.time.weeklyMinutes)} available</dd>
          </div>
          <div>
            <dt className="text-border">Scheduled study</dt>
            <dd className="m-0 mt-1 font-semibold text-white">
              about {hours(plan.time.requiredMinutes)} of your {hours(plan.time.availableMinutes)}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-sm leading-6 text-border">{plan.statusMessage}</p>
        <p className="mt-2 text-xs text-border">Dates follow your time zone ({plan.timeZone.replace(/_/g, " ")}).</p>
      </Card>

      {props.onSave ? <SavePlan onSave={props.onSave} /> : null}
      <TodayAndPdf props={props} />

      <div role="note" className="flex gap-3 rounded-xl border border-border bg-white px-4 py-3 text-sm text-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <p>
          <span className="font-semibold text-primary">This is a learning outline, not a finished course.</span> {authored.length} of the {plan.skills.length} skills in your plan have a
          written lesson today; they link to it. The rest are marked <span className="font-semibold text-primary">Outline</span>: the plan shows what you&rsquo;ll learn and how
          it&rsquo;s checked, and lessons are added over time. Nothing is saved, so reloading this tab clears the plan.
        </p>
      </div>

      <Section id="objectives-heading" title="Your learning objectives" icon={<Flag className="h-5 w-5 text-accent" aria-hidden="true" />}>
        <ul className="m-0 list-none space-y-3 p-0">
          {plan.objectives.map((objective) => (
            <li key={objective.text} className="text-sm">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-primary">
                {objective.text}
                {objective.goal ? <Badge tone="accent">Your goal</Badge> : null}
              </p>
              {objective.skillIds.length ? (
                <p className="mt-1 text-secondary">Built through: {objective.skillIds.map((id) => plan.skills.find((skill) => skill.skillId === id)?.title ?? id).join("; ")}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="timeline-heading" title="Timeline" icon={<CalendarDays className="h-5 w-5 text-accent" aria-hidden="true" />}>
        <ol className="m-0 list-none space-y-0 border-l-2 border-border p-0 pl-5">
          {plan.months.map((month) => (
            <li key={month.index} className="relative pb-4 last:pb-0">
              <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-accent" aria-hidden="true" />
              <p className="text-sm font-semibold text-primary">
                Month {month.index + 1}: {month.milestone}
              </p>
              <p className="text-xs text-secondary">
                {shortDate(month.startDate)} – {shortDate(month.endDate)} · {month.skills.length} {month.skills.length === 1 ? "skill" : "skills"} · {hours(month.minutes)}
              </p>
            </li>
          ))}
        </ol>
      </Section>

      <section aria-labelledby="months-heading" className="space-y-3">
        <h2 id="months-heading" className="text-base font-semibold text-primary">
          Month by month
        </h2>
        <p className="text-sm text-secondary">Open a month, then a week, to see each day&rsquo;s tasks. {plan.session ? `Each study day is one ${plan.session.minutes}-minute session: learn, practise, recall and reflect. Longer topics and projects continue over several days.` : "Every study day ends with a five-minute reflection."}</p>
        {plan.months.map((month) => (
          <MonthBlock key={month.index} month={month} plan={plan} defaultOpen={month.index === 0} />
        ))}
      </section>

      <Section id="projects-heading" title="Projects" icon={<ClipboardList className="h-5 w-5 text-accent" aria-hidden="true" />}>
        <ul className="m-0 list-none space-y-5 p-0">
          {plan.projects.map((project) => (
            <li key={project.id} className="text-sm">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-primary">
                {project.title}
                <Badge tone={project.kind === "capstone" ? "accent" : "neutral"}>
                  Month {project.month + 1} · {project.minutes} min
                </Badge>
              </p>
              <p className="mt-1 text-secondary">{project.brief}</p>
              <p className="mt-1 text-secondary">{project.tailoring}</p>
              <p className="mt-2 font-medium text-primary">Deliverables</p>
              <ul className="mt-1 space-y-1 pl-5 text-secondary">
                {project.requirements.map((requirement) => (
                  <li key={requirement}>{requirement}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {plan.omittedProjects?.map((project) => (
          <p key={project.id} className="mt-5 rounded-md border border-border bg-tint p-3 text-sm text-secondary">
            <span className="font-semibold text-primary">Left out: </span>
            {project.reason}
          </p>
        ))}
      </Section>

      <Section id="why-heading" title="Why each skill is in your plan" icon={<Lightbulb className="h-5 w-5 text-accent" aria-hidden="true" />}>
        <ul className="m-0 list-none space-y-5 p-0">
          {plan.skills.map((skill) => (
            <li key={skill.skillId} className="text-sm">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-primary">
                {skill.title}
                {skill.safety ? (
                  <Badge tone="accent">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Required safety topic
                  </Badge>
                ) : null}
                <Badge tone="outline">{TREATMENT_LABEL[skill.treatment]}</Badge>
              </p>
              <p className="mt-1 text-xs text-secondary">
                Month {skill.month + 1} · {skill.minutes} min · {skill.content.status === "authored" ? "Written lesson" : "Outline"}
              </p>
              <ul className="mt-1 space-y-1 pl-5 text-secondary">
                {skill.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {plan.deferred.length ? (
          <div className="mt-6 rounded-xl bg-subtle p-4">
            <p className="text-sm font-semibold text-primary">Left out of this plan</p>
            <ul className="mt-2 space-y-2 pl-5 text-sm text-secondary">
              {plan.deferred.map((skill) => (
                <li key={skill.skillId}>
                  <span className="font-medium text-primary">{skill.title}.</span> {skill.reason}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Section>

      <Section id="resources-heading" title="Learning resources" icon={<BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />}>
        {authored.length ? (
          <>
            <p className="text-sm text-secondary">Written lessons in your plan:</p>
            <ul className="m-0 mt-2 list-none space-y-2 p-0">
              {authored.map((skill) => (
                <li key={skill.skillId} className="text-sm">
                  <Link href={skill.content.href ?? "/academies"} className="font-medium text-primary underline decoration-border underline-offset-2 hover:decoration-accent">
                    {skill.title}
                  </Link>
                  <span className="text-secondary"> · month {skill.month + 1}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <p className="mt-4 text-sm text-secondary">
          We only list lessons written for Slavo.io. Outside articles, videos and tools are added once a person has checked them, so none appear yet.
        </p>
      </Section>

      <Section id="completion-heading" title="How you'll know you've finished" icon={<CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />}>
        <ul className="m-0 space-y-1 pl-5 text-sm text-secondary">
          {plan.completion.map((criterion) => (
            <li key={criterion}>{criterion}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-secondary">Check-ins are self-assessed against each milestone&rsquo;s criteria. They aren&rsquo;t graded tests or certificates.</p>
      </Section>

      <RevisePanel track={props.track} answers={props.answers} bounds={props.bounds} onRegenerate={props.onRegenerate} />

      <p className="text-xs text-muted">
        Plan built by {plan.versions.engine} from {plan.versions.template}, {plan.versions.skillGraph} and your placement ({plan.versions.assessment.blueprint}). The same answers always
        produce the same plan.
      </p>
      <Footer props={props} />
    </div>
  );
}

export function PlanView(props: PlanViewProps) {
  const { state } = props;
  if (state.status === "loading") {
    return (
      <p role="status" className="text-sm text-secondary">
        Building your plan…
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-xl border border-border bg-white px-4 py-3 text-sm text-danger">
          {state.message}
        </p>
        <Footer props={props} />
      </div>
    );
  }
  if (state.status === "no_fit") return <NoFitView noFit={state.noFit} props={props} />;
  return <PlanBody plan={state.plan} props={props} />;
}
