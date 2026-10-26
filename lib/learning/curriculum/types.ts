/**
 * Curriculum engine contracts (04). Client-safe: the skill graph, templates
 * and plans contain no secrets. Plans are generated on the server from a
 * verified placement handoff, but the shapes are shared with the UI.
 */
import type { CodingLevel, DurationMonths, ProfessionId } from "../catalog/types";
import type { Placement, StartingLevel } from "../assessment/types";
import type { CareerObjective, CodingPreference, DailyMinutes, RoleLevel, Weekday } from "../onboarding/options";
import type { SessionMinutes, SessionStage } from "../microlearning/sessions";

/** Knowledge a learner needs before starting the skill. */
export type SkillLevel = "foundation" | "intermediate" | "advanced";
export type SkillDomain = "universal" | "marketing" | "automation" | "data";

/** Only resources that exist on Slavo.io. External resources need a human curator first (04 §7). */
export type ResourceRef = { kind: "lesson"; lessonId: string };

export interface SkillNode {
  /** Stable ID shared with the catalog and the assessment bank. */
  id: string;
  title: string;
  domain: SkillDomain;
  level: SkillLevel;
  /** What the learner can do afterwards: observable, 1–3 statements. */
  objectives: string[];
  /** Hard prerequisites: these must come first. */
  prerequisites: string[];
  /** Minutes for a full lesson, the practice exercise, and the shortened lesson used when placement says `review`. */
  minutes: { learn: number; practice: number; review: number };
  requiresCoding: boolean;
  /** Safety requirements: `essential` skills are always in every plan and never skipped. */
  safety: { essential: boolean; guidance: string };
  /** The practical exercise, in one sentence. */
  practice: string;
  /** How completion is checked (the preview has no graded checks, so this is self-assessed against the criteria). */
  assessment: string;
  /** Measurable completion criteria. */
  completion: string[];
  resources: ResourceRef[];
}

export interface ProjectTemplate {
  id: string;
  title: string;
  brief: string;
  /** Deliverables. */
  requirements: string[];
  /** Skills the project applies; all must be in the plan, else the project is deferred. */
  skills: string[];
  minutes: number;
  completion: string[];
  /**
   * Start no sooner than `days` after the plan's last task for `skillId`: for work that needs
   * time outside sessions first, like a two-week log kept during normal work.
   */
  after?: { skillId: string; days: number };
  /** Microlearning plans only; legacy minutes-per-day plans keep their pinned content. */
  sessionsOnly?: boolean;
}

/** One month of a template: a milestone plus the skills and project that reach it. */
export interface TemplateMonth {
  milestone: string;
  /** "By the end of this month you can…" */
  objective: string;
  /** `core` skills stay in a reduced plan; `elective` ones are the first to be left out. */
  skills: { id: string; priority: "core" | "elective" }[];
  project?: ProjectTemplate;
  /** The final month carries the capstone. */
  capstone?: ProjectTemplate;
  completion: string[];
}

export interface CurriculumTemplate {
  id: string;
  version: string;
  trackId: string;
  durationMonths: DurationMonths;
  title: string;
  summary: string;
  months: TemplateMonth[];
  /** Track outcome (catalog text) → skills that serve it. Every track outcome is mapped. */
  outcomeSkills: Record<string, string[]>;
}

export type Treatment = "full" | "review" | "refresher";

export type TaskKind = "lesson" | "practice" | "review_lesson" | "refresher" | "spaced_review" | "project" | "capstone" | "milestone_check" | "reflection";

export interface TaskContent {
  /**
   * `authored`: a written lesson exists (href). `outline`: title and objectives
   * only, the lesson isn't written yet. `self_guided`: a project, check-in,
   * review or reflection described in the plan itself.
   */
  status: "authored" | "outline" | "self_guided";
  href?: string;
}

export interface PlanTask {
  id: string;
  kind: TaskKind;
  title: string;
  minutes: number;
  skillId?: string;
  /** For spaced review: the skills recalled in this session. */
  skillIds?: string[];
  projectId?: string;
  part?: { index: number; of: number };
  content: TaskContent;
}

export interface PlanDay {
  date: string;
  weekday: Weekday;
  minutes: number;
  tasks: PlanTask[];
  /** A study day the plan leaves free: catch up, rest or go deeper. */
  buffer: boolean;
}

export interface PlanWeek {
  index: number;
  startDate: string;
  endDate: string;
  objective: string;
  minutes: number;
  days: PlanDay[];
}

export interface PlanMonth {
  index: number;
  startDate: string;
  endDate: string;
  milestone: string;
  objective: string;
  completion: string[];
  skills: string[];
  projectId?: string;
  minutes: number;
  weeks: PlanWeek[];
}

export interface PlannedSkill {
  skillId: string;
  title: string;
  month: number;
  treatment: Treatment;
  placement: Placement | "not_measured";
  safety: boolean;
  minutes: number;
  reasons: string[];
  objectives: string[];
  content: TaskContent;
}

export interface DeferredSkill {
  skillId: string;
  title: string;
  reason: string;
}

export interface PlannedProject {
  id: string;
  kind: "project" | "capstone";
  title: string;
  brief: string;
  requirements: string[];
  completion: string[];
  month: number;
  minutes: number;
  /** One line tailoring the brief to the learner's profession. */
  tailoring: string;
}

export interface PlanObjective {
  text: string;
  /** One of the outcomes the learner chose. */
  goal: boolean;
  skillIds: string[];
}

export interface PlanVersions {
  engine: string;
  template: string;
  skillGraph: string;
  lessons: string;
  catalog: string;
  assessment: { blueprint: string; bank: string };
}

/** Everything the engine needs. All values are validated before they get here. */
export interface PlanInput {
  trackId: string;
  trackName: string;
  trackCodingLevel: CodingLevel;
  trackOutcomes: string[];
  profession: ProfessionId;
  professionLabel: string;
  roleLevel: RoleLevel | null;
  objective: CareerObjective | null;
  outcomes: string[];
  codingPreference: CodingPreference;
  durationMonths: DurationMonths;
  /** Legacy (Phases 01B–01C): minutes per study day. Give this or `sessionMinutes`, not both. */
  dailyMinutes?: DailyMinutes;
  /** Microlearning (Phase 01D): one 12-, 24- or 45-minute session per study day. */
  sessionMinutes?: SessionMinutes;
  studyDays: Weekday[];
  startDate: string;
  timeZone: string;
  scope: "full" | "core";
  placement: {
    blueprintVersion: string;
    bankVersion: string;
    startingLevel: StartingLevel;
    skills: Record<string, Placement>;
  };
}

export type FitStatus = "fits" | "full" | "reduced";

export interface PlanTime {
  /** Study minutes available between the start and end dates. */
  availableMinutes: number;
  /** Required minutes the plan schedules (never more than available). */
  requiredMinutes: number;
  weeklyMinutes: number;
  studyDays: number;
}

export interface Plan {
  versions: PlanVersions;
  trackId: string;
  trackName: string;
  durationMonths: DurationMonths;
  startDate: string;
  endDate: string;
  timeZone: string;
  scope: "full" | "core";
  status: FitStatus;
  statusMessage: string;
  objectives: PlanObjective[];
  time: PlanTime;
  /** Microlearning plans: the daily session format. Absent on legacy plans. */
  session?: { minutes: SessionMinutes; name: string; allocation: Record<SessionStage, number> };
  skills: PlannedSkill[];
  deferred: DeferredSkill[];
  projects: PlannedProject[];
  /** Optional projects left out so the plan fits, with a learner-facing reason. Absent when none were left out. */
  omittedProjects?: OmittedProject[];
  months: PlanMonth[];
  completion: string[];
}

export interface OmittedProject {
  id: string;
  title: string;
  month: number;
  reason: string;
}

export type FitOption =
  | { kind: "reduce_scope"; label: string; detail: string; leftOut: DeferredSkill[] }
  | { kind: "more_minutes"; label: string; detail: string; dailyMinutes?: DailyMinutes; sessionMinutes?: SessionMinutes }
  | { kind: "more_days"; label: string; detail: string; studyDays: Weekday[] }
  | { kind: "longer_duration"; label: string; detail: string; durationMonths: DurationMonths };

export interface NoFit {
  versions: PlanVersions;
  trackId: string;
  durationMonths: DurationMonths;
  scope: "full" | "core";
  message: string;
  time: PlanTime & { neededMinutes: number };
  options: FitOption[];
}

export type PlanOutcome = { fits: true; plan: Plan } | { fits: false; noFit: NoFit };
