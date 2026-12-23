/**
 * Slavo.io 3.0 academy and track catalog types.
 * Spec: docs/slavo-3.0/01-product-vision.md §3–4 and 06-data-model.md §2.
 * The catalog is typed data today and maps 1:1 onto the proposed `academies`
 * and `tracks` tables when content editing moves out of code.
 */

export type AcademyId =
  | "ai-for-everyone"
  | "software-engineering"
  | "ai-engineering-automation"
  | "digital-careers-remote-life";

/** `planned`: no learner content yet. `preview`: a sample that saves nothing. `available`: complete curriculum. */
export type Availability = "planned" | "preview" | "available";

/** `none`: never shows code. `optional`: code variants only if the learner opts in. `required`: writes code. */
export type CodingLevel = "none" | "optional" | "required";

export type AudienceType = "non_technical" | "technical" | "mixed";

export type DurationMonths = 3 | 6 | 9 | 12;

export const SUPPORTED_DURATIONS: readonly DurationMonths[] = [3, 6, 9, 12];

/** Lucide icon names the UI maps to components (one icon per academy or track; no per-academy colors). */
export type CatalogIcon =
  | "Sparkles"
  | "Code2"
  | "Workflow"
  | "Globe2"
  | "GraduationCap"
  | "Zap"
  | "Briefcase"
  | "Megaphone"
  | "Gauge"
  | "Calculator"
  | "Handshake"
  | "Users"
  | "KanbanSquare"
  | "BarChart3"
  | "Clapperboard"
  | "Bot"
  | "Blocks"
  | "Braces"
  | "FileCode2"
  | "Rocket"
  | "Laptop"
  | "Plane"
  | "Store"
  | "BadgeCheck";

export type ProfessionId =
  | "marketing"
  | "finance_accounting"
  | "sales"
  | "human_resources"
  | "project_management"
  | "business_owner"
  | "content_creator"
  | "data_analysis"
  | "operations"
  | "customer_support"
  | "education"
  | "healthcare_admin"
  | "software_engineering"
  | "it_operations"
  | "design"
  | "student"
  | "career_changer"
  | "other";

export interface Profession {
  id: ProfessionId;
  label: string;
}

export interface SkillRef {
  /** Stable skill ID used by the curriculum engine (04 §2.1), e.g. `ai.verify-claims`. */
  id: string;
  title: string;
  requiresCoding: boolean;
  /** AI safety competency: placement can never skip it (lib/learning/assessment). */
  safety?: boolean;
}

export interface Academy {
  id: AcademyId;
  slug: string;
  name: string;
  /** One-line promise (01 §3). */
  promise: string;
  description: string;
  whoItsFor: string[];
  whatYouLearn: string[];
  icon: CatalogIcon;
  position: number;
  catalogVersion: string;
}

export interface TrackAvailability {
  status: Availability;
  /** What exists today, in one honest sentence. */
  note: string;
  /** Present only for `preview`: the public sample a learner can try now. */
  preview?: { href: string; label: string; scope: string };
}

export interface ExampleProject {
  title: string;
  description: string;
}

export interface Track {
  /** Stable ID. Never changes, even if the slug or name does. */
  id: string;
  slug: string;
  academyId: AcademyId;
  name: string;
  /** One line for cards. */
  summary: string;
  description: string;
  audience: { type: AudienceType; summary: string };
  /** Who it is designed for. `"*"` means every profession. */
  professions: ProfessionId[] | "*";
  levels: { beginner: boolean; intermediate: boolean };
  coding: { level: CodingLevel; summary: string };
  /** Plan lengths the curriculum engine will offer (subset of 3/6/9/12 months). */
  durationsMonths: DurationMonths[];
  outcomes: string[];
  /** Skills the track builds on (from AI From Zero or earlier tracks). Validated against the skill list. */
  prerequisiteSkills: string[];
  exampleProjects: ExampleProject[];
  availability: TrackAvailability;
  /** Other academies that also list this track (with a link to its home academy). Never its own academy. */
  crossListedIn?: AcademyId[];
  icon: CatalogIcon;
  position: number;
  catalogVersion: string;
}

/**
 * A documented future track: named so the catalog's coverage is honest, but
 * with no page, no assessment and no curriculum. It becomes a `Track` only
 * when its scope is approved.
 */
export interface PlannedAddition {
  /** Proposed slug. Must not collide with an existing track. */
  proposedSlug: string;
  academyId: AcademyId;
  name: string;
  summary: string;
  /** Existing tracks that cover part of this today. */
  coveredTodayBy: string[];
  /** Why it isn't a track yet. */
  status: string;
}
