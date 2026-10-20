/**
 * Strict parsing for plan preview requests. Exact keys only; every value is
 * checked against the catalog, the onboarding option lists and the calendar.
 */
import { getTrackById } from "../catalog";
import { professions } from "../catalog/reference";
import type { DurationMonths, ProfessionId } from "../catalog/types";
import type { AssessmentProfile } from "../assessment/types";
import { parseProfile } from "../assessment/validate";
import { CAREER_OBJECTIVES, dailyMinuteOptions, isOneOf, ROLE_LEVELS, WEEKDAYS, type CareerObjective, type DailyMinutes, type RoleLevel, type Weekday } from "../onboarding/options";
import { parseIsoDate } from "../onboarding/schedule";
import { MAX_OUTCOMES } from "../onboarding/answers";
import { isSessionMinutes, sessionForLegacyMinutes, type SessionMinutes } from "../microlearning/sessions";
import { addDaysIso, isValidTimeZone, startDateBoundsIn } from "./dates";
import { getTemplate } from "./templates";

/** A token (~1 KB) plus the plan settings; anything larger is abuse. */
export const MAX_PLAN_BODY_BYTES = 6144;

export interface PlanSettings {
  trackId: string;
  roleLevel: RoleLevel;
  objective: CareerObjective;
  outcomes: string[];
  durationMonths: DurationMonths;
  /** One session per study day. Legacy requests send `dailyMinutes`, which is mapped here. */
  sessionMinutes: SessionMinutes;
  /** Set when the request used the legacy `dailyMinutes` field. */
  legacyDailyMinutes?: DailyMinutes;
  studyDays: Weekday[];
  startDate: string;
  timeZone: string;
  scope: "full" | "core";
}

export interface PlanRequest {
  handoff: string;
  profile: AssessmentProfile;
  plan: PlanSettings;
}

type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };
const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}
function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

const BASE_KEYS = ["trackId", "roleLevel", "objective", "outcomes", "durationMonths", "studyDays", "startDate", "timeZone", "scope"] as const;
/** Exactly one time setting: `sessionMinutes` (Phase 01D) or the legacy `dailyMinutes` (Phases 01B–01C). */
const SETTINGS_KEYS = [...BASE_KEYS, "sessionMinutes"] as const;
const LEGACY_SETTINGS_KEYS = [...BASE_KEYS, "dailyMinutes"] as const;

/**
 * Validates plan settings. Start dates are checked in the learner's time
 * zone, with one day of grace so a request sent just after midnight (or from
 * a tab left open overnight) isn't rejected.
 */
export function parsePlanSettings(value: unknown, now: Date = new Date()): Parsed<PlanSettings> {
  if (!isPlainObject(value) || !(hasExactKeys(value, SETTINGS_KEYS) || hasExactKeys(value, LEGACY_SETTINGS_KEYS))) return fail("Invalid plan settings.");
  const { trackId, roleLevel, objective, outcomes, durationMonths, dailyMinutes, sessionMinutes, studyDays, startDate, timeZone, scope } = value;
  const track = typeof trackId === "string" ? getTrackById(trackId) : undefined;
  if (!track) return fail("Unknown track.");
  if (!isOneOf(ROLE_LEVELS, roleLevel)) return fail("Invalid role level.");
  if (!isOneOf(CAREER_OBJECTIVES, objective)) return fail("Invalid goal.");
  if (!Array.isArray(outcomes) || outcomes.length === 0 || outcomes.length > MAX_OUTCOMES || new Set(outcomes).size !== outcomes.length || !outcomes.every((outcome) => typeof outcome === "string" && track.outcomes.includes(outcome))) {
    return fail("Choose one to three of the track's outcomes.");
  }
  if (typeof durationMonths !== "number" || !track.durationsMonths.includes(durationMonths as DurationMonths)) return fail("That plan length isn't offered for this track.");
  if (!getTemplate(track.id, durationMonths)) return fail("That plan length isn't ready for this track yet.");
  let session: SessionMinutes;
  let legacy: DailyMinutes | undefined;
  if (sessionMinutes !== undefined) {
    if (!isSessionMinutes(sessionMinutes)) return fail("Choose a 12-, 24- or 45-minute session.");
    session = sessionMinutes;
  } else {
    if (typeof dailyMinutes !== "number" || !(dailyMinuteOptions as readonly number[]).includes(dailyMinutes)) return fail("Invalid daily study time.");
    legacy = dailyMinutes as DailyMinutes;
    session = sessionForLegacyMinutes(legacy);
  }
  if (!Array.isArray(studyDays) || studyDays.length === 0 || studyDays.length > 7 || new Set(studyDays).size !== studyDays.length || !studyDays.every((day) => isOneOf(WEEKDAYS, day))) {
    return fail("Choose your study days.");
  }
  if (!isValidTimeZone(timeZone)) return fail("Choose a valid time zone.");
  if (typeof startDate !== "string" || !parseIsoDate(startDate)) return fail("Enter a valid start date.");
  const bounds = startDateBoundsIn(timeZone, now);
  if (startDate < addDaysIso(bounds.min, -1) || startDate > bounds.max) return fail("Choose a start date from today up to 90 days ahead.");
  if (scope !== "full" && scope !== "core") return fail("Invalid scope.");
  return {
    ok: true,
    value: {
      trackId: track.id,
      roleLevel,
      objective,
      outcomes: outcomes as string[],
      durationMonths: durationMonths as DurationMonths,
      sessionMinutes: session,
      ...(legacy ? { legacyDailyMinutes: legacy } : {}),
      // Canonical weekday order, so equivalent requests produce identical plans.
      studyDays: WEEKDAYS.filter((day) => (studyDays as string[]).includes(day)),
      startDate,
      timeZone,
      scope,
    },
  };
}

export function parsePlanRequest(value: unknown, now: Date = new Date()): Parsed<PlanRequest> {
  if (!isPlainObject(value) || !hasExactKeys(value, ["handoff", "profile", "plan"])) return fail("Invalid request.");
  if (typeof value.handoff !== "string" || value.handoff.length === 0 || value.handoff.length > 2048) return fail("Invalid placement result.");
  const profile = parseProfile(value.profile);
  if (!profile.ok) return profile;
  const plan = parsePlanSettings(value.plan, now);
  if (!plan.ok) return plan;
  return { ok: true, value: { handoff: value.handoff, profile: profile.value, plan: plan.value } };
}

export function professionLabel(id: ProfessionId): string {
  return professions.find((profession) => profession.id === id)?.label ?? "Other professionals";
}

export interface SessionRequest extends PlanRequest {
  /** A calendar date in the plan's time zone; null means "today" there. */
  date: string | null;
}

/** Plan request plus an optional date to preview (today, a future start, or another study day). */
export function parseSessionRequest(value: unknown, now: Date = new Date()): Parsed<SessionRequest> {
  if (!isPlainObject(value) || !hasExactKeys(value, ["handoff", "profile", "plan", "date"])) return fail("Invalid request.");
  const { date, ...rest } = value;
  if (date !== null && (typeof date !== "string" || !parseIsoDate(date))) return fail("Enter a valid date.");
  const request = parsePlanRequest(rest, now);
  if (!request.ok) return request;
  return { ok: true, value: { ...request.value, date: date as string | null } };
}

