/**
 * Onboarding answers for /start, per-step validation and derived values.
 * Pure and client-safe. Answers stay in memory in the browser tab: nothing
 * here is sent anywhere except the four assessment fields (`toAssessmentProfile`).
 */
import type { CodingLevel, DurationMonths, ProfessionId, Track } from "../catalog/types";
import type { AssessmentProfile } from "../assessment/types";
import type { AiExperience, CareerObjective, CodingPreference, RoleLevel, TechnicalExperience, Weekday } from "./options";
import type { SessionMinutes } from "../microlearning/sessions";
import { parseIsoDate } from "./schedule";
import { isValidTimeZone } from "../curriculum/dates";

export const STEPS = ["track", "background", "objectives", "experience", "coding", "duration", "schedule", "review"] as const;
export type StepId = (typeof STEPS)[number];

export const stepTitles: Record<StepId, string> = {
  track: "Choose a learning track",
  background: "Your professional background",
  objectives: "Your goals",
  experience: "Your AI and technical experience",
  coding: "Coding preferences",
  duration: "Plan length",
  schedule: "Your study time",
  review: "Review your answers",
};

export const MAX_OUTCOMES = 3;

export interface OnboardingAnswers {
  trackId: string | null;
  profession: ProfessionId | null;
  roleLevel: RoleLevel | null;
  objective: CareerObjective | null;
  /** Up to three of the track's outcomes. */
  outcomes: string[];
  aiExperience: AiExperience | null;
  technicalExperience: TechnicalExperience | null;
  codingPreference: CodingPreference | null;
  durationMonths: DurationMonths | null;
  studyDays: Weekday[];
  /** One 12-, 24- or 45-minute session per study day (Phase 01D; replaces minutes per day). */
  sessionMinutes: SessionMinutes | null;
  /** ISO date, a calendar date in `timeZone`. */
  startDate: string;
  /** IANA time zone; decides what "today" is for the start date and the plan's calendar. */
  timeZone: string;
}

export function emptyAnswers(trackId: string | null = null, startDate = "", timeZone = "UTC"): OnboardingAnswers {
  return {
    trackId,
    profession: null,
    roleLevel: null,
    objective: null,
    outcomes: [],
    aiExperience: null,
    technicalExperience: null,
    codingPreference: null,
    durationMonths: null,
    studyDays: ["mon", "wed", "fri"],
    sessionMinutes: 24,
    startDate,
    timeZone,
  };
}

/** Switching track keeps the profile but drops answers that belong to the old track. */
export function withTrack(answers: OnboardingAnswers, track: Track): OnboardingAnswers {
  if (answers.trackId === track.id) return answers;
  const durationMonths =
    answers.durationMonths && track.durationsMonths.includes(answers.durationMonths) ? answers.durationMonths : track.durationsMonths.length === 1 ? track.durationsMonths[0] : null;
  return { ...answers, trackId: track.id, outcomes: answers.outcomes.filter((outcome) => track.outcomes.includes(outcome)), durationMonths };
}

export interface CodingConflict {
  /** `blocking`: the track can't be taken with this preference. `info`: it can, with this caveat. */
  severity: "info" | "blocking";
  message: string;
}

/** Explains a mismatch between the learner's coding preference and the track's coding level. */
export function codingConflict(level: CodingLevel, trackName: string, preference: CodingPreference | null): CodingConflict | null {
  if (!preference) return null;
  const wantsCode = preference === "want_to_learn_code" || preference === "already_code";
  if (level === "none" && wantsCode) {
    return {
      severity: "info",
      message: `${trackName} has no coding, so your plan won't include code. If you want to learn to code, the Software Engineering academy has coding tracks you can take later.`,
    };
  }
  if (level === "required" && !wantsCode) {
    return {
      severity: "blocking",
      message: `${trackName} involves writing code, which doesn't match your preference. Choose a different track, or change your preference if you're open to learning code.`,
    };
  }
  if (level === "optional" && !wantsCode) {
    return { severity: "info", message: `${trackName} has optional code exercises. With your preference they stay hidden, and the placement check asks no coding questions.` };
  }
  return null;
}

export type StepErrors = Partial<Record<keyof OnboardingAnswers, string>>;

export function stepErrors(step: StepId, answers: OnboardingAnswers, track: Track | undefined, today?: { min: string; max: string }): StepErrors {
  const errors: StepErrors = {};
  switch (step) {
    case "track":
      if (!track) errors.trackId = "Choose a track to continue.";
      break;
    case "background":
      if (!answers.profession) errors.profession = "Choose the profession closest to yours.";
      if (!answers.roleLevel) errors.roleLevel = "Choose your role level.";
      break;
    case "objectives":
      if (!answers.objective) errors.objective = "Choose your main goal.";
      if (!answers.outcomes.length) errors.outcomes = "Choose at least one outcome.";
      else if (answers.outcomes.length > MAX_OUTCOMES) errors.outcomes = `Choose up to ${MAX_OUTCOMES} outcomes.`;
      break;
    case "experience":
      if (!answers.aiExperience) errors.aiExperience = "Choose your AI experience.";
      if (!answers.technicalExperience) errors.technicalExperience = "Choose your technical experience.";
      break;
    case "coding":
      if (!answers.codingPreference) errors.codingPreference = "Choose a coding preference.";
      else if (track && codingConflict(track.coding.level, track.name, answers.codingPreference)?.severity === "blocking") {
        errors.codingPreference = "This preference doesn't fit the track. Change it or choose another track.";
      }
      break;
    case "duration":
      if (!answers.durationMonths) errors.durationMonths = "Choose a plan length.";
      else if (track && !track.durationsMonths.includes(answers.durationMonths)) errors.durationMonths = `${track.name} isn't offered at that length.`;
      break;
    case "schedule": {
      if (!answers.studyDays.length) errors.studyDays = "Choose at least one study day.";
      if (!answers.sessionMinutes) errors.sessionMinutes = "Choose a session length.";
      if (!isValidTimeZone(answers.timeZone)) errors.timeZone = "Choose your time zone.";
      const date = parseIsoDate(answers.startDate);
      if (!date) errors.startDate = "Enter a valid start date.";
      else if (today && (answers.startDate < today.min || answers.startDate > today.max)) errors.startDate = "Choose a start date from today up to 90 days ahead.";
      break;
    }
    case "review":
      break;
  }
  return errors;
}

/** The first step that still has errors, or null when everything is complete. */
export function firstIncompleteStep(answers: OnboardingAnswers, track: Track | undefined, today?: { min: string; max: string }): StepId | null {
  return STEPS.find((step) => Object.keys(stepErrors(step, answers, track, today)).length > 0) ?? null;
}

/** The only onboarding fields the assessment API receives. */
export function toAssessmentProfile(answers: OnboardingAnswers): AssessmentProfile | null {
  const { profession, aiExperience, technicalExperience, codingPreference } = answers;
  if (!profession || !aiExperience || !technicalExperience || !codingPreference) return null;
  return { profession, aiExperience, technicalExperience, codingPreference };
}

/**
 * What to do with the preview when the session changes. `undefined` = not
 * known yet (first auth read). Signing out or switching accounts clears it; a
 * guest who signs in keeps their own answers.
 */
export function previewOwnerChange(previous: string | null | undefined, next: string | null): "init" | "keep" | "adopt" | "clear" {
  if (previous === undefined) return "init";
  if (previous === next) return "keep";
  if (previous === null) return "adopt";
  return "clear";
}
