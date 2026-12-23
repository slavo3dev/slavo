import type { Availability, Track } from "../catalog/types";
import { getBlueprint } from "./blueprints";

/**
 * Two separate readiness indicators (Phase 01B):
 * - assessment: can the learner take the placement check for this track?
 * - curriculum: does the track have learner content? (the catalog's `availability`)
 * A ready assessment never implies a complete curriculum.
 */
export type AssessmentReadiness = "ready" | "planned";

export interface TrackReadiness {
  assessment: AssessmentReadiness;
  curriculum: Availability;
}

export function assessmentReadiness(trackId: string): AssessmentReadiness {
  return getBlueprint(trackId) ? "ready" : "planned";
}

export function isAssessmentReady(trackId: string): boolean {
  return assessmentReadiness(trackId) === "ready";
}

export function trackReadiness(track: Track): TrackReadiness {
  return { assessment: assessmentReadiness(track.id), curriculum: track.availability.status };
}

export const assessmentReadinessLabel: Record<AssessmentReadiness, string> = {
  ready: "Placement check ready",
  planned: "Placement check coming soon",
};

export function startHref(track: Pick<Track, "slug">): string {
  return `/start?track=${encodeURIComponent(track.slug)}`;
}
