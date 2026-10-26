"use client";

import Link from "next/link";
import { AlertTriangle, Info } from "lucide-react";
import clsx from "clsx";
import { professions, type DurationMonths, type ProfessionId, type Track } from "lib/learning/catalog";
import {
  aiExperiences,
  careerObjectives,
  codingPreferences,
  isOneOf,
  labelOf,
  roleLevels,
  technicalExperiences,
  weekdays,
  AI_EXPERIENCES,
  CAREER_OBJECTIVES,
  CODING_PREFERENCES,
  ROLE_LEVELS,
  TECHNICAL_EXPERIENCES,
  type Weekday,
} from "lib/learning/onboarding/options";
import { codingConflict, MAX_OUTCOMES, stepTitles, type OnboardingAnswers, type StepErrors, type StepId } from "lib/learning/onboarding/answers";
import { isSessionMinutes, SESSION_FORMATS, SESSION_MINUTES } from "lib/learning/microlearning/sessions";
import { estimateSchedule, formatHours, type ScheduleEstimate } from "lib/learning/onboarding/schedule";
import { Button, Card, Checkbox, Input, RadioGroup, Select } from "@/components/ui";
import { codingLabel } from "lib/learning/catalog";
import { timeZoneOptions } from "lib/learning/curriculum/dates";

interface StepProps {
  answers: OnboardingAnswers;
  track: Track;
  errors: StepErrors;
  update: (patch: Partial<OnboardingAnswers>) => void;
}

const PROFESSION_IDS = professions.map((profession) => profession.id);
const DURATIONS: DurationMonths[] = [3, 6, 9, 12];

export function BackgroundStep({ answers, errors, update }: StepProps) {
  return (
    <div className="space-y-8">
      <Select
        id="profession"
        label="Which profession is closest to yours?"
        hint="Your placement questions use examples from this field."
        placeholder="Choose a profession"
        required
        value={answers.profession ?? ""}
        error={errors.profession}
        onChange={(event) => update({ profession: isOneOf<ProfessionId>(PROFESSION_IDS, event.target.value) ? event.target.value : null })}
        options={professions.map((profession) => ({ value: profession.id, label: profession.label }))}
      />
      <RadioGroup
        name="roleLevel"
        legend="What's your role level?"
        required
        inline
        value={answers.roleLevel ?? undefined}
        error={errors.roleLevel}
        onChange={(value) => update({ roleLevel: isOneOf(ROLE_LEVELS, value) ? value : null })}
        options={roleLevels.map((option) => ({ value: option.value, label: option.label }))}
      />
    </div>
  );
}

export function ObjectivesStep({ answers, track, errors, update }: StepProps) {
  const toggle = (outcome: string, checked: boolean) => {
    const next = checked ? [...answers.outcomes, outcome] : answers.outcomes.filter((entry) => entry !== outcome);
    update({ outcomes: next.slice(0, MAX_OUTCOMES) });
  };
  const atLimit = answers.outcomes.length >= MAX_OUTCOMES;
  return (
    <div className="space-y-8">
      <RadioGroup
        name="objective"
        legend="What's your main professional goal?"
        required
        inline
        value={answers.objective ?? undefined}
        error={errors.objective}
        onChange={(value) => update({ objective: isOneOf(CAREER_OBJECTIVES, value) ? value : null })}
        options={careerObjectives.map((option) => ({ value: option.value, label: option.label }))}
      />
      <fieldset aria-describedby="outcomes-hint" aria-invalid={errors.outcomes ? true : undefined} className="space-y-3">
        <legend className="text-sm font-semibold text-primary">
          What do you want to be able to do after {track.name}?<span className="text-danger"> *</span>
        </legend>
        <p id="outcomes-hint" className="text-sm text-muted">
          Choose up to {MAX_OUTCOMES}. Your plan will put these first. {answers.outcomes.length} of {MAX_OUTCOMES} chosen.
        </p>
        <div className="grid gap-3">
          {track.outcomes.map((outcome, index) => {
            const checked = answers.outcomes.includes(outcome);
            return (
              <div key={outcome} className={clsx("rounded-xl border bg-white p-4", checked ? "border-accent bg-tint" : "border-border")}>
                <Checkbox id={`outcome-${index}`} label={outcome} checked={checked} disabled={!checked && atLimit} onChange={(event) => toggle(outcome, event.target.checked)} />
              </div>
            );
          })}
        </div>
        {errors.outcomes ? <p className="text-sm font-medium text-danger">{errors.outcomes}</p> : null}
      </fieldset>
    </div>
  );
}

export function ExperienceStep({ answers, errors, update }: StepProps) {
  return (
    <div className="space-y-8">
      <RadioGroup
        name="aiExperience"
        legend="How much have you used AI tools?"
        hint="This sets where your placement questions start. It isn't scored."
        required
        value={answers.aiExperience ?? undefined}
        error={errors.aiExperience}
        onChange={(value) => update({ aiExperience: isOneOf(AI_EXPERIENCES, value) ? value : null })}
        options={aiExperiences.map((option) => ({ value: option.value, label: option.label, description: option.description }))}
      />
      <RadioGroup
        name="technicalExperience"
        legend="Which tools are you comfortable with?"
        hint="Choose the most technical one that applies."
        required
        value={answers.technicalExperience ?? undefined}
        error={errors.technicalExperience}
        onChange={(value) => update({ technicalExperience: isOneOf(TECHNICAL_EXPERIENCES, value) ? value : null })}
        options={technicalExperiences.map((option) => ({ value: option.value, label: option.label, description: option.description }))}
      />
    </div>
  );
}

export function CodingStep({ answers, track, errors, update }: StepProps) {
  const conflict = codingConflict(track.coding.level, track.name, answers.codingPreference);
  return (
    <div className="space-y-6">
      <p className="text-sm text-secondary">
        {track.name}: <span className="font-semibold text-primary">{codingLabel[track.coding.level]}</span>. {track.coding.summary}
      </p>
      <RadioGroup
        name="codingPreference"
        legend="How do you feel about code?"
        required
        value={answers.codingPreference ?? undefined}
        error={errors.codingPreference}
        onChange={(value) => update({ codingPreference: isOneOf(CODING_PREFERENCES, value) ? value : null })}
        options={codingPreferences.map((option) => ({ value: option.value, label: option.label, description: option.description }))}
      />
      {conflict ? (
        <div
          role="status"
          className={clsx("flex gap-3 rounded-xl p-4 text-sm", conflict.severity === "blocking" ? "border border-danger bg-white text-primary" : "bg-tint text-primary")}
        >
          {conflict.severity === "blocking" ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
          ) : (
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
          )}
          <p>
            {conflict.message}
            {conflict.severity === "info" && track.coding.level === "none" ? (
              <>
                {" "}
                <Link href="/academies/software-engineering" className="font-semibold text-accent">
                  See coding tracks
                </Link>
                .
              </>
            ) : null}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function DurationStep({ answers, track, errors, update }: StepProps) {
  return (
    <RadioGroup
      name="durationMonths"
      legend={`How long should your ${track.name} plan be?`}
      hint={
        track.durationsMonths.length === 1
          ? `${track.name} is a ${track.durationsMonths[0]}-month plan. Other lengths aren't offered for this track.`
          : "Longer plans move at a gentler pace. Lengths a track doesn't offer are unavailable."
      }
      required
      inline
      value={answers.durationMonths ? String(answers.durationMonths) : undefined}
      error={errors.durationMonths}
      onChange={(value) => {
        const months = Number(value) as DurationMonths;
        if (track.durationsMonths.includes(months)) update({ durationMonths: months });
      }}
      options={DURATIONS.map((months) => {
        const offered = track.durationsMonths.includes(months);
        return {
          value: String(months),
          label: `${months} months`,
          description: offered ? undefined : "Not offered for this track",
          disabled: !offered,
        };
      })}
    />
  );
}

export function ScheduleStep({ answers, errors, update, bounds }: StepProps & { bounds: { min: string; max: string } }) {
  const toggleDay = (day: Weekday, checked: boolean) => {
    const set = new Set(answers.studyDays);
    if (checked) set.add(day);
    else set.delete(day);
    update({ studyDays: weekdays.map((option) => option.value).filter((value) => set.has(value)) });
  };
  const estimate =
    answers.durationMonths && answers.sessionMinutes
      ? estimateSchedule({ durationMonths: answers.durationMonths, dailyMinutes: answers.sessionMinutes, studyDays: answers.studyDays, startDate: answers.startDate })
      : null;

  return (
    <div className="space-y-8">
      <fieldset aria-describedby="days-hint" aria-invalid={errors.studyDays ? true : undefined} className="space-y-3">
        <legend className="text-sm font-semibold text-primary">
          Which days can you study?<span className="text-danger"> *</span>
        </legend>
        <p id="days-hint" className="text-sm text-muted">
          The other days are planned rest.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {weekdays.map((day) => (
            <div key={day.value} className="rounded-xl border border-border bg-white px-3 py-2.5 has-[:checked]:border-accent has-[:checked]:bg-tint">
              <Checkbox id={`day-${day.value}`} label={day.label} checked={answers.studyDays.includes(day.value)} onChange={(event) => toggleDay(day.value, event.target.checked)} />
            </div>
          ))}
        </div>
        {errors.studyDays ? <p className="text-sm font-medium text-danger">{errors.studyDays}</p> : null}
      </fieldset>
      <RadioGroup
        name="sessionMinutes"
        legend="How long is each study session?"
        hint="One session per study day: learn, practise, recall and reflect. Longer topics continue the next day."
        required
        value={answers.sessionMinutes ? String(answers.sessionMinutes) : undefined}
        error={errors.sessionMinutes}
        onChange={(value) => {
          const minutes = Number(value);
          if (isSessionMinutes(minutes)) update({ sessionMinutes: minutes });
        }}
        options={SESSION_MINUTES.map((minutes) => {
          const format = SESSION_FORMATS[minutes];
          const { learn, practice, recall, reflect } = format.allocation;
          const note =
            minutes === 24
              ? " Recommended: enough time for full lessons and the projects."
              : minutes === 12
                ? " Fits the core curriculum; some tracks leave out optional skills or projects."
                : "";
          return { value: String(minutes), label: `${minutes} minutes · ${format.name}${minutes === 24 ? " (recommended)" : ""}`, description: `${format.description} About ${learn} learn, ${practice} practice, ${recall} recall, ${reflect} reflect.${note}` };
        })}
      />
      <Select
        id="timeZone"
        label="Your time zone"
        hint="Your plan's dates follow this time zone."
        required
        value={answers.timeZone}
        error={errors.timeZone}
        onChange={(event) => update({ timeZone: event.target.value })}
        options={timeZoneOptions(answers.timeZone).map((zone) => ({ value: zone, label: zone.replace(/_/g, " ") }))}
        className="sm:max-w-sm"
      />
      <Input
        id="startDate"
        type="date"
        label="When would you like to start?"
        hint="Any day from today up to 90 days ahead."
        required
        min={bounds.min}
        max={bounds.max}
        value={answers.startDate}
        error={errors.startDate}
        onChange={(event) => update({ startDate: event.target.value })}
        className="sm:max-w-xs"
      />
      {estimate ? <ScheduleSummary estimate={estimate} durationMonths={answers.durationMonths ?? 0} /> : null}
    </div>
  );
}

export function ScheduleSummary({ estimate, durationMonths }: { estimate: ScheduleEstimate; durationMonths: number }) {
  return (
    <Card tone="highlight" as="section" aria-labelledby="estimate-heading" aria-live="polite">
      <h2 id="estimate-heading" className="text-base font-semibold text-primary">
        Estimated learning time
      </h2>
      <dl className="m-0 mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-secondary">Each week</dt>
          <dd className="m-0 mt-1 text-2xl font-semibold text-primary">{formatHours(estimate.weeklyHours)}</dd>
          <dd className="m-0 text-sm text-secondary">
            {estimate.studyDaysPerWeek} {estimate.studyDaysPerWeek === 1 ? "day" : "days"} × {estimate.studyDaysPerWeek ? estimate.weeklyMinutes / estimate.studyDaysPerWeek : 0} min
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-secondary">In total</dt>
          <dd className="m-0 mt-1 text-2xl font-semibold text-primary">about {formatHours(estimate.totalHours)}</dd>
          <dd className="m-0 text-sm text-secondary">
            over {durationMonths} months (about {estimate.weeks} weeks)
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-secondary">Planned end</dt>
          <dd className="m-0 mt-1 text-2xl font-semibold text-primary">{estimate.endDate ? formatDate(estimate.endDate) : "—"}</dd>
        </div>
      </dl>
    </Card>
  );
}

export function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function ReviewStep({ answers, track, onEdit }: { answers: OnboardingAnswers; track: Track; onEdit: (step: StepId) => void }) {
  const estimate =
    answers.durationMonths && answers.sessionMinutes
      ? estimateSchedule({ durationMonths: answers.durationMonths, dailyMinutes: answers.sessionMinutes, studyDays: answers.studyDays, startDate: answers.startDate })
      : null;
  const rows: { step: StepId; items: [string, string][] }[] = [
    { step: "track", items: [["Track", track.name]] },
    {
      step: "background",
      items: [
        ["Profession", professions.find((profession) => profession.id === answers.profession)?.label ?? "Not answered"],
        ["Role level", labelOf(roleLevels, answers.roleLevel)],
      ],
    },
    {
      step: "objectives",
      items: [
        ["Main goal", labelOf(careerObjectives, answers.objective)],
        ["Outcomes", answers.outcomes.join("; ") || "Not answered"],
      ],
    },
    {
      step: "experience",
      items: [
        ["AI experience", labelOf(aiExperiences, answers.aiExperience)],
        ["Technical experience", labelOf(technicalExperiences, answers.technicalExperience)],
      ],
    },
    { step: "coding", items: [["Coding preference", labelOf(codingPreferences, answers.codingPreference)]] },
    { step: "duration", items: [["Plan length", answers.durationMonths ? `${answers.durationMonths} months` : "Not answered"]] },
    {
      step: "schedule",
      items: [
        ["Study days", weekdays.filter((day) => answers.studyDays.includes(day.value)).map((day) => day.label).join(", ") || "Not answered"],
        ["Session", answers.sessionMinutes ? `${answers.sessionMinutes} minutes · ${SESSION_FORMATS[answers.sessionMinutes].name}` : "Not answered"],
        ["Start date", answers.startDate ? formatDate(answers.startDate) : "Not answered"],
        ["Time zone", answers.timeZone.replace(/_/g, " ")],
      ],
    },
  ];
  return (
    <div className="space-y-6">
      <ul className="m-0 list-none space-y-3 p-0">
        {rows.map((row) => (
          <li key={row.step} className="rounded-xl border border-border bg-white p-4">
            <div className="flex items-start justify-between gap-4">
              <dl className="m-0 grid flex-1 gap-2 sm:grid-cols-[10rem_1fr]">
                {row.items.map(([term, value]) => (
                  <div key={term} className="contents">
                    <dt className="text-sm font-medium text-secondary">{term}</dt>
                    <dd className="m-0 text-sm font-semibold text-primary">{value}</dd>
                  </div>
                ))}
              </dl>
              <Button variant="ghost" size="sm" onClick={() => onEdit(row.step)} aria-label={`Edit ${stepTitles[row.step].toLowerCase()}`}>
                Edit
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {estimate && answers.durationMonths ? <ScheduleSummary estimate={estimate} durationMonths={answers.durationMonths} /> : null}
      <p className="text-sm text-secondary">
        Next is a short placement check of 6 to 9 questions. It isn&rsquo;t a test: it finds what your plan can skip, review or teach from the start. Your answers are scored on
        our server and aren&rsquo;t stored.
      </p>
    </div>
  );
}
