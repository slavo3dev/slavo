/**
 * Deterministic item selection (03 §3.4–3.5). Pure: the bank is passed in, so
 * this module holds no answer keys and the same inputs always give the same
 * items. Determinism is what lets the server re-derive the issued items from
 * `(track, profile, seed, versions)` when scoring, instead of trusting the
 * browser's list.
 */
import type { CodingLevel } from "../catalog/types";
import type { AiExperience, CodingPreference } from "../onboarding/options";
import { MAX_ITEMS, MIN_ITEMS } from "./blueprints";
import type { AssessmentItem, Blueprint, Pool, SelectionContext, SelectionResult } from "./types";
import { POOL_ORDER } from "./types";

/** 32-bit FNV-1a. Used to rank items by seed independently of bank order. */
export function hash32(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function seededRank(seed: number, itemId: string): number {
  return hash32(`${seed >>> 0}:${itemId}`);
}

export const SEED_MAX = 0xffffffff;

export function isValidSeed(seed: unknown): seed is number {
  return typeof seed === "number" && Number.isInteger(seed) && seed >= 0 && seed <= SEED_MAX;
}

/**
 * The coding gate (03 §3.4). A code item is eligible only if the track allows
 * code at all, and the learner opted in or the track requires it.
 */
export function codingGateAllows(item: Pick<AssessmentItem, "requiresCoding">, trackCodingLevel: CodingLevel, preference: CodingPreference): boolean {
  if (!item.requiresCoding) return true;
  if (trackCodingLevel === "none") return false;
  if (trackCodingLevel === "required") return true;
  return preference === "want_to_learn_code" || preference === "already_code";
}

/** Technical slots allowed for this learner (0 when the gate is closed). */
export function technicalSlots(blueprint: Blueprint, trackCodingLevel: CodingLevel, preference: CodingPreference): { slots: number; basicOnly: boolean } {
  if (trackCodingLevel === "none") return { slots: 0, basicOnly: false };
  if (trackCodingLevel === "required" || preference === "already_code") return { slots: blueprint.pools.technical, basicOnly: false };
  if (preference === "want_to_learn_code") return { slots: Math.min(blueprint.pools.technical, 1), basicOnly: true };
  return { slots: 0, basicOnly: false };
}

export function targetDifficulty(aiExperience: AiExperience): number {
  if (aiExperience === "none" || aiExperience === "tried_chat_tools") return 1;
  if (aiExperience === "build_with_ai") return 2.5;
  return 2;
}

const isLive = (item: AssessmentItem) => item.status === "reviewed" || item.status === "published";

/** Items a learner may see for this track at all (status, track, profession, coding gate). */
export function eligibleItems(bank: readonly AssessmentItem[], context: SelectionContext): AssessmentItem[] {
  const { trackId, trackCodingLevel, profile } = context;
  return bank.filter(
    (item) =>
      isLive(item) &&
      (item.tracks === "*" || item.tracks.includes(trackId)) &&
      (item.professions === "*" || item.professions.includes(profile.profession)) &&
      codingGateAllows(item, trackCodingLevel, profile.codingPreference),
  );
}

interface PickState {
  covered: Set<string>;
  safetyLeft: Set<string>;
  chosen: AssessmentItem[];
}

/** Greedy pick: uncovered safety skills, then new skills, then profession fit, then difficulty, then the seed. */
function pick(candidates: AssessmentItem[], count: number, state: PickState, context: SelectionContext): AssessmentItem[] {
  const target = targetDifficulty(context.profile.aiExperience);
  const remaining = candidates.filter((item) => !state.chosen.includes(item));
  const picked: AssessmentItem[] = [];
  while (picked.length < count && remaining.length) {
    const scored = remaining.map((item) => ({
      item,
      key: [
        item.skillIds.filter((id) => state.safetyLeft.has(id)).length,
        item.skillIds.filter((id) => !state.covered.has(id)).length,
        item.professions === "*" ? 0 : 1,
        -Math.abs(item.difficulty - target),
        -seededRank(context.seed, item.id),
      ],
    }));
    scored.sort((a, b) => {
      for (let index = 0; index < a.key.length; index += 1) if (a.key[index] !== b.key[index]) return b.key[index] - a.key[index];
      return 0;
    });
    const best = scored[0].item;
    picked.push(best);
    state.chosen.push(best);
    remaining.splice(remaining.indexOf(best), 1);
    for (const id of best.skillIds) {
      state.covered.add(id);
      state.safetyLeft.delete(id);
    }
  }
  return picked;
}

/**
 * Selects 6–9 items for one learner. Fails with `coverage` (and the learner is
 * not assessed) if the bank can't supply at least six eligible items.
 */
export function selectItems(bank: readonly AssessmentItem[], blueprint: Blueprint, context: SelectionContext): SelectionResult {
  const eligible = eligibleItems(bank, context);
  const byPool = (pool: Pool) => eligible.filter((item) => item.pool === pool);
  const state: PickState = { covered: new Set(), safetyLeft: new Set(blueprint.safetySkills), chosen: [] };
  const technical = technicalSlots(blueprint, context.trackCodingLevel, context.profile.codingPreference);

  const wanted: Record<Pool, number> = {
    universal: blueprint.pools.universal,
    profession: blueprint.pools.profession,
    track_core: blueprint.pools.track_core,
    technical: technical.slots,
  };

  let shortfall = 0;
  for (const pool of POOL_ORDER) {
    let candidates = byPool(pool);
    if (pool === "technical" && technical.basicOnly) candidates = candidates.filter((item) => item.difficulty === 1);
    const picked = pick(candidates, wanted[pool], state, context);
    if (pool !== "technical") shortfall += wanted[pool] - picked.length;
  }

  // Borrow for empty slots: track core, then profession, then universal (03 §3.5 step 4).
  for (const pool of ["track_core", "profession", "universal"] as const) {
    if (shortfall <= 0) break;
    shortfall -= pick(byPool(pool), shortfall, state, context).length;
  }

  const items = state.chosen
    .map((item, order) => ({ item, order }))
    .sort((a, b) => POOL_ORDER.indexOf(a.item.pool) - POOL_ORDER.indexOf(b.item.pool) || a.item.difficulty - b.item.difficulty || a.order - b.order)
    .map(({ item }) => item)
    .slice(0, MAX_ITEMS);

  if (items.length < MIN_ITEMS) {
    return {
      ok: false,
      reason: "coverage",
      eligible: eligible.length,
      message: "There aren't enough questions for this combination yet, so the placement check can't start.",
    };
  }
  return { ok: true, items };
}
