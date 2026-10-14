import "server-only";
import { getTrackById } from "../catalog";
import { verifyPlacement, type HandoffError } from "../assessment/handoff.server";
import { generatePlan } from "./engine";
import type { PlanOutcome } from "./types";
import { professionLabel, type PlanRequest } from "./validate";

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
    dailyMinutes: plan.dailyMinutes,
    studyDays: plan.studyDays,
    startDate: plan.startDate,
    timeZone: plan.timeZone,
    scope: plan.scope,
    placement: { blueprintVersion: claims.blueprintVersion, bankVersion: claims.bankVersion, startingLevel: claims.startingLevel, skills: claims.skills },
  });
  return { ok: true, data: outcome };
}
