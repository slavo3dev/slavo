/**
 * Placement assessment contracts (03 §3). Client-safe: nothing here contains
 * answer keys. Keys live only in `bank.server.ts`.
 */
import type { CodingLevel, ProfessionId } from "../catalog/types";
import type { AiExperience, CodingPreference, TechnicalExperience } from "../onboarding/options";

export type Pool = "universal" | "profession" | "track_core" | "technical";
export const POOL_ORDER: readonly Pool[] = ["universal", "profession", "track_core", "technical"];

export type ItemType = "single_choice" | "scenario_choice";
export type ItemStatus = "draft" | "reviewed" | "published" | "retired";
export type Difficulty = 1 | 2 | 3;

export interface ItemOption {
  /** Stable within an item: "a", "b", "c", "d". */
  id: string;
  label: string;
}

/** A bank item, including its answer key. Server-only data. */
export interface AssessmentItem {
  id: string;
  version: number;
  pool: Pool;
  /** 1–2 skills from the catalog skill list. */
  skillIds: string[];
  /** Track IDs, or "*" for every track. */
  tracks: string[] | "*";
  professions: ProfessionId[] | "*";
  requiresCoding: boolean;
  difficulty: Difficulty;
  type: ItemType;
  prompt: string;
  options: ItemOption[];
  answerKey: string;
  /** Shown after submission. */
  feedback: string;
  status: ItemStatus;
}

/** What the browser receives before submitting: no key, feedback, skills or difficulty. */
export interface PublicItem {
  id: string;
  type: ItemType;
  prompt: string;
  options: ItemOption[];
}

export interface Blueprint {
  trackId: string;
  version: string;
  /** Items per pool. `technical` is a maximum, filled only if the coding gate allows. */
  pools: { universal: number; profession: number; track_core: number; technical: number };
  /** Skills the placement summary reports on, in curriculum order. */
  focusSkills: string[];
  /** Safety competencies: at least one item each, and never placed as `skip`. */
  safetySkills: string[];
}

/** The parts of the onboarding profile that shape the assessment. */
export interface AssessmentProfile {
  profession: ProfessionId;
  aiExperience: AiExperience;
  technicalExperience: TechnicalExperience;
  codingPreference: CodingPreference;
}

export interface SelectionContext {
  trackId: string;
  trackCodingLevel: CodingLevel;
  profile: AssessmentProfile;
  seed: number;
}

export type SelectionResult =
  | { ok: true; items: AssessmentItem[] }
  | { ok: false; reason: "coverage"; message: string; eligible: number };

/** Returned by the issue endpoint. */
export interface IssuedAssessment {
  trackId: string;
  blueprintVersion: string;
  bankVersion: string;
  seed: number;
  items: PublicItem[];
}

export interface SubmittedAnswer {
  itemId: string;
  optionId: string;
}

export interface AssessmentSubmission {
  trackId: string;
  blueprintVersion: string;
  bankVersion: string;
  seed: number;
  profile: AssessmentProfile;
  answers: SubmittedAnswer[];
}

export type Placement = "skip" | "review" | "learn";

export interface SkillPlacement {
  skillId: string;
  title: string;
  placement: Placement;
  safety: boolean;
  /** Items that measured this skill (0 = not measured). */
  measured: number;
  correct: number;
  /** Plain-language reason, never a percentage. */
  explanation: string;
}

export type StartingLevel = "foundations" | "building" | "intermediate";

export interface ItemReview {
  itemId: string;
  prompt: string;
  chosen: string;
  matched: boolean;
  feedback: string;
}

export interface PlacementResult {
  trackId: string;
  blueprintVersion: string;
  bankVersion: string;
  seed: number;
  startingLevel: StartingLevel;
  startingLevelLabel: string;
  startingLevelExplanation: string;
  skills: SkillPlacement[];
  /** Safety skills that the plan must include (all of them; `review` or `learn`). */
  safetyTopics: SkillPlacement[];
  /** Ordered focus for the future curriculum. */
  focus: string[];
  items: ItemReview[];
  /** Always "not_assessed": placement is not proficiency evidence (03 §3.1). */
  proficiency: "not_assessed";
}

/** Signed, time-limited proof of a server-computed placement (handoff.server.ts). Opaque to the browser. */
export interface PlacementHandoff {
  token: string;
  expiresAt: string;
}

/** Returned by the score endpoint. */
export interface ScoredAssessment {
  placement: PlacementResult;
  handoff: PlacementHandoff;
}

export type AssessmentError =
  | "INVALID_INPUT"
  | "NOT_READY"
  | "VERSION_MISMATCH"
  | "COVERAGE"
  | "TOO_LARGE"
  | "RATE_LIMITED"
  | "UNSUPPORTED_MEDIA_TYPE";

export type AssessmentApiResult<T> = { ok: true; data: T } | { ok: false; code: AssessmentError; message: string };
