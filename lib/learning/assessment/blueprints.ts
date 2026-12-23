import type { Blueprint } from "./types";

/**
 * Track blueprints (03 §3.3). Client-safe: pool sizes and skill lists only.
 * A track's placement assessment is "ready" exactly when it has a blueprint
 * here and the bank covers it (checked by `validateBank`).
 */
export const blueprints: Record<string, Blueprint> = {
  "ai-from-zero": {
    trackId: "ai-from-zero",
    version: "ai-from-zero.bp.1",
    pools: { universal: 3, profession: 2, track_core: 1, technical: 0 },
    focusSkills: [
      "ai.limits",
      "ai.verify-claims",
      "data.confidentiality",
      "ai.human-oversight",
      "ai.prompt-structure",
      "ai.iterate",
      "ai.everyday-tasks",
      "ai.bias-fairness",
    ],
    safetySkills: ["ai.verify-claims", "data.confidentiality", "ai.human-oversight"],
  },
  "ai-for-marketing": {
    trackId: "ai-for-marketing",
    version: "ai-for-marketing.bp.1",
    pools: { universal: 2, profession: 3, track_core: 2, technical: 0 },
    focusSkills: [
      "ai.verify-claims",
      "data.confidentiality",
      "mkt.brand-safety",
      "ai.prompt-structure",
      "mkt.audience-research",
      "mkt.content-workflow",
      "mkt.campaign-analysis",
    ],
    safetySkills: ["ai.verify-claims", "data.confidentiality", "mkt.brand-safety"],
  },
};

export const MIN_ITEMS = 6;
export const MAX_ITEMS = 9;

export function getBlueprint(trackId: string): Blueprint | undefined {
  return Object.prototype.hasOwnProperty.call(blueprints, trackId) ? blueprints[trackId] : undefined;
}

export function blueprintSize(blueprint: Blueprint): { min: number; max: number } {
  const { universal, profession, track_core, technical } = blueprint.pools;
  const base = universal + profession + track_core;
  return { min: base, max: base + technical };
}
