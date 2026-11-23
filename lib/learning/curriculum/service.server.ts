import "server-only";
import { getTrackById } from "../catalog";
import { verifyPlacement, type HandoffClaims, type HandoffError } from "../assessment/handoff.server";
import { generatePlan } from "./engine";
import type { Plan, PlanOutcome } from "./types";
import { professionLabel, type PlanRequest, type SessionRequest } from "./validate";
import { todayInTimeZone } from "./dates";
import { lessonContentForSkill } from "../content/lessons";
import { buildSessionScript, buildToday, type LessonSource } from "../microlearning/assemble";
import type { SessionPreview } from "./service.types";
import { roadmapPdf } from "../roadmap/roadmap";

/**
 * Plan preview: verify the signed placement, then run the pure engine.
 * Stateless: nothing is stored, logged or sent to an AI provider. The
 * placement comes only from the verified token, never from the request body.
 */

export type PlanError = "INVALID_HANDOFF" | "HANDOFF_EXPIRED" | "HANDOFF_INCOMPATIBLE" | "HANDOFF_MISMATCH" | "NOT_CONFIGURED" | "NOT_READY";

export const planErrorStatus: Record<PlanError, number> = {
  INVALID_HANDOFF: 400,
  HANDOFF_EXPIRED: 410,
  HANDOFF_INCOMPATIBLE: 409,
  HANDOFF_MISMATCH: 409,
  NOT_CONFIGURED: 503,
  NOT_READY: 404,
};

const handoffErrors: Record<HandoffError, { code: PlanError; message: string }> = {
  MISSING_SECRET: { code: "NOT_CONFIGURED", message: "Plan previews aren't configured on this server yet." },
  MALFORMED: { code: "INVALID_HANDOFF", message: "Your placement result couldn't be verified. Please retake the placement check." },
  BAD_SIGNATURE: { code: "INVALID_HANDOFF", message: "Your placement result couldn't be verified. Please retake the placement check." },
  EXPIRED: { code: "HANDOFF_EXPIRED", message: "Your placement result has expired. Placement results last two hours; please retake the check." },
  INCOMPATIBLE: { code: "HANDOFF_INCOMPATIBLE", message: "The placement check changed since you took it. Please retake it." },
  MISMATCH: { code: "HANDOFF_MISMATCH", message: "Your placement was for a different track or profile. Please retake the placement check." },
};

export function previewPlan(request: PlanRequest, nowSeconds?: number): { ok: true; data: PlanOutcome } | { ok: false; code: PlanError; message: string } {
  const result = planWithClaims(request, nowSeconds);
  return result.ok ? { ok: true, data: result.data } : result;
}

/** The plan outcome plus the verified placement claims it was built from (for saving the plan). */
export function planWithClaims(request: PlanRequest, nowSeconds?: number): { ok: true; data: PlanOutcome; claims: HandoffClaims } | { ok: false; code: PlanError; message: string } {
  const verified = verifyPlacement(request.handoff, { trackId: request.plan.trackId, profile: request.profile }, nowSeconds);
  if (!verified.ok) return { ok: false, ...handoffErrors[verified.error] };
  const track = getTrackById(request.plan.trackId);
  if (!track) return { ok: false, code: "NOT_READY", message: "This track has no plan yet." };
  const { claims } = verified;
  const { plan } = request;
  const outcome = generatePlan({
    trackId: track.id,
    trackName: track.name,
    trackCodingLevel: track.coding.level,
    trackOutcomes: track.outcomes,
    profession: claims.profile.profession,
    professionLabel: professionLabel(claims.profile.profession),
    roleLevel: plan.roleLevel,
    objective: plan.objective,
    outcomes: plan.outcomes,
    codingPreference: claims.profile.codingPreference,
    durationMonths: plan.durationMonths,
    sessionMinutes: plan.sessionMinutes,
    studyDays: plan.studyDays,
    startDate: plan.startDate,
    timeZone: plan.timeZone,
    scope: plan.scope,
    placement: { blueprintVersion: claims.blueprintVersion, bankVersion: claims.bankVersion, startingLevel: claims.startingLevel, skills: claims.skills },
  });
  return { ok: true, data: outcome, claims };
}

// ── Phase 01D: Today's session and the PDF roadmap ──────────────────────

/** Lessons come from the server-side library only; clients get public scripts. */
export const serverLessons: LessonSource = { forSkill: lessonContentForSkill };

export type PlanPreviewError = PlanError | "PLAN_NO_FIT";

function fittedPlan(request: PlanRequest, nowSeconds?: number): { ok: true; plan: Plan } | { ok: false; code: PlanPreviewError; message: string } {
  const result = previewPlan(request, nowSeconds);
  if (!result.ok) return result;
  if (!result.data.fits) return { ok: false, code: "PLAN_NO_FIT", message: "This schedule doesn't fit the plan. Choose one of the options first." };
  return { ok: true, plan: result.data.plan };
}

export const previewErrorStatus: Record<PlanPreviewError, number> = { ...planErrorStatus, PLAN_NO_FIT: 409 };

export type { SessionPreview } from "./service.types";

/**
 * Today's session (or another date's): regenerates the plan from the signed
 * placement, then assembles the day. The client never supplies the plan.
 */
export function previewSession(request: SessionRequest, now: Date = new Date()): { ok: true; data: SessionPreview } | { ok: false; code: PlanPreviewError; message: string } {
  const fitted = fittedPlan(request, Math.floor(now.getTime() / 1000));
  if (!fitted.ok) return fitted;
  const today = todayInTimeZone(fitted.plan.timeZone, now);
  const date = request.date ?? today;
  const session = buildToday(fitted.plan, date, serverLessons);
  return { ok: true, data: { today, session, script: session.state === "scheduled" ? buildSessionScript(fitted.plan, date, serverLessons) : null } };
}

/** The PDF roadmap of the plan the same request would show. */
export function previewRoadmap(request: PlanRequest, nowSeconds?: number): { ok: true; pdf: Uint8Array; fileName: string } | { ok: false; code: PlanPreviewError; message: string } {
  const fitted = fittedPlan(request, nowSeconds);
  if (!fitted.ok) return fitted;
  return { ok: true, pdf: roadmapPdf(fitted.plan, serverLessons), fileName: `slavo-roadmap-${fitted.plan.trackId}-${fitted.plan.startDate}.pdf` };
}
