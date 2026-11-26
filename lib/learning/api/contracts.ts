/**
 * Slavo.io learning API, version 1: the shapes web and the future React Native app share
 * (doc 15 §4). Client-safe: types and constants only, no server code, no answer keys.
 *
 * Status:
 * - The preview routes (`/api/plans/preview`, `/api/sessions/preview`, `/api/plans/roadmap`,
 *   `/api/lessons/check`) are live and unversioned. They keep working unchanged.
 * - The `/api/v1/me/*` routes are built (Phase 02B.2 Part B) and answer 503 `NOT_READY` unless
 *   `LEARNING_PERSISTENCE_ENABLED=true` (off in production until the owner approves). Identity
 *   always comes from the verified session (bearer token on mobile, cookie session on web:
 *   lib/auth/requestIdentity.ts), never from a body or query.
 */
import type { CheckResult, PublicLesson } from "../content/model";
import type { Plan, PlanVersions } from "../curriculum/types";
import type { SessionPreview } from "../curriculum/service.types";
import type { SessionComposition } from "../microlearning/player";
import type { PlayerScript } from "../microlearning/player";
import type { SessionMinutes } from "../microlearning/sessions";
import type { Weekday } from "../onboarding/options";

export const API_VERSION = "v1";
/** Clients send this header; the server answers 400 `UNSUPPORTED_VERSION` for an unknown one. */
export const API_VERSION_HEADER = "Slavo-Api-Version";
/** Every mutation except a single check answer (a new attempt each time) carries one, so retries and offline sync are idempotent. */
export const IDEMPOTENCY_FIELD = "clientEventId";

// ── Envelope ────────────────────────────────────────────────────────────
export type ApiErrorCode =
  | "INVALID_INPUT"
  | "UNSUPPORTED_VERSION"
  | "UNAUTHENTICATED" // no session, or an invalid, expired or conflicting credential
  | "FORBIDDEN" // e.g. a cross-site cookie mutation
  | "NOT_FOUND" // also for another learner's resource: never reveal it exists
  | "LESSON_CHANGED" // the lesson version is no longer current; reload it
  | "SESSION_CLOSED" // the session is completed or superseded
  | "CONFLICT" // a clientEventId reused for a different request
  | "RATE_LIMITED"
  | "PLAN_NO_FIT"
  | "NOT_ELIGIBLE" // B6: e.g. a mentor review for a skill that doesn't need one
  | "AI_UNAVAILABLE" // B7: the AI Learning Mentor couldn't answer (provider error or configuration)
  | "NOT_READY"; // persistence not enabled (readiness gate)

export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: { code: ApiErrorCode; message: string } };

// ── GET /api/v1/me/plan ─────────────────────────────────────────────────
export interface ActivePlanResponse {
  planId: string;
  revisionId: string;
  revision: number;
  status: "active" | "paused" | "completed" | "archived";
  versions: PlanVersions & { assembly?: string };
  plan: Plan;
  /** Work before this date belongs to earlier revisions and is never rewritten. */
  effectiveFrom: string;
}

// ── POST /api/v1/me/plan (create or regenerate from the saved placement) ─
/** Part B: the first saved plan comes from the signed placement handoff, as in the preview. */
export interface SavePlanRequest {
  clientEventId: string;
  handoff: string;
  profile: { profession: string; aiExperience: string; technicalExperience: string; codingPreference: string };
  plan: Record<string, unknown>;
  /** Optional personal goal (up to 200 characters); display only. */
  learningGoal?: string | null;
}

export interface SavePlanResponse {
  planId: string;
  revisionId: string;
  revision: number;
  replayed: boolean;
}

// ── GET/PUT /api/v1/me/profile ───────────────────────────────────────────
export interface ProfileResponse {
  professionId: string;
  roleLevel: string | null;
  careerObjective: string | null;
  outcomes: string[];
  codingPreference: string;
  sessionMinutes: number | null;
  studyDays: string[];
  timeZone: string;
  learningGoal: string | null;
}

export interface ProfileUpdateRequest {
  clientEventId: string;
  learningGoal: string | null;
}

export interface PlanSettingsRequest {
  clientEventId: string;
  sessionMinutes: SessionMinutes;
  studyDays: Weekday[];
  startDate: string;
  timeZone: string;
  scope: "full" | "core";
}

// ── GET /api/v1/me/today?date=YYYY-MM-DD ────────────────────────────────
export interface TodayResponse extends SessionPreview {
  /** The issued session behind the script, when the day has one. */
  sessionId: string | null;
  status: "issued" | "completed" | "none";
  progress: SessionProgress | null;
  /** Part B: how today's session was put together from the learner's record (absent on previews). */
  composition?: TodayComposition;
}

/** Part B (B3): why today's session holds what it holds. Explanatory only. */
export type TodayComposition = SessionComposition & {
  /** Past date with no issued session: missed days are never issued late; today continues where you stopped. */
  missed?: boolean;
  /** Nothing to learn or review today. */
  caughtUp?: boolean;
  /** B6: a session started on an earlier day, with saved work, continues today instead of a new one. */
  resumed?: { from: string };
  /** B6: what kind of day today is. "catch_up": a buffer day or a day after the roadmap's end, used because work is behind. */
  dayKind?: "roadmap" | "catch_up";
  /** B6: every task of the roadmap is done; only reviews remain. */
  roadmapComplete?: boolean;
  /** B6: a buffer day on the roadmap while the learner is on track: free, as planned. */
  freeDay?: boolean;
};

export interface SessionProgress {
  /** Script block id -> state, from the server's verified results. */
  checks: Record<string, { attempts: number; correct: boolean; revealed: boolean }>;
  /** blockId -> items done (exercise criteria, checklist items, flashcards rated). */
  items: Record<string, number>;
  /** blockIds with a saved written answer. */
  written: string[];
  /** blockId -> the learner's own saved text, so any device can resume (added in Part B). */
  texts?: Record<string, string>;
  /** Part B: recall answers by block id (one attempt each); explanation answers are in `texts` as "blockId:promptId". */
  recall?: Record<string, { optionId: string; correct: boolean; counts: boolean; correctOptionId?: string; explanation?: string }>;
}

// ── POST /api/v1/me/sessions/:id/recall ─────────────────────────────────
export interface RecallAnswerRequest {
  blockId: string;
  optionId: string;
}
export interface RecallAnswerResponse {
  correct: boolean;
  /** False when this learner had answered the question before: it can't count towards mastery. */
  counts: boolean;
  correctOptionId: string;
  explanation: string;
  replayed: boolean;
}

// ── PUT /api/v1/me/sessions/:id/explanation/:blockId ────────────────────
export interface ExplanationRequest {
  clientEventId: string;
  answers: Partial<Record<"what" | "how" | "problem" | "learned", string>>;
}

// ── GET /api/v1/me/skills ───────────────────────────────────────────────
export interface SkillsResponse {
  skills: {
    skillId: string;
    title: string;
    month: number;
    safety: boolean;
    gating: "hard" | "guided";
    state: "locked" | "available" | "completed" | "practise_again" | "needs_mentor_review" | "demonstrated" | "credited";
    lockedBy: { skillId: string; title: string }[];
    recommendedAfter: { skillId: string; title: string }[];
    refreshDue: boolean;
    masteryAttempts: number;
    /** B6: the latest mentor review for this skill, if the learner asked for one. */
    mentorReview?: MentorReviewStatus;
  }[];
}

/** B6: a learner's view of their mentor review request. */
export interface MentorReviewStatus {
  status: "requested" | "demonstrated" | "not_yet";
  requestedAt: string;
  decidedAt?: string;
  feedback?: string;
}

// ── POST /api/v1/me/skills/{skillId}/mentor-review ──────────────────────
export interface MentorReviewRequest {
  clientEventId: string;
  note?: string;
}

// ── GET /api/v1/me/schedule ─────────────────────────────────────────────
/** B6: the adaptive schedule. The initial roadmap keeps its own dates; this is where the remaining work now falls. */
export interface ScheduleResponse {
  version: string;
  from: string;
  plannedEndDate: string;
  projectedEndDate: string | null;
  behindDays: number;
  remainingSessions: number;
  complete: boolean;
  /** Skills waiting for a mentor review (the projection assumes they pass). */
  assumesMentorReview: { skillId: string; title: string }[];
  sessions: {
    date: string;
    kind: "roadmap" | "buffer" | "after_end";
    minutes: number;
    reviews: number;
    practiseAgain: string | null;
    items: { taskId: string; title: string; kind: string; minutes: number; skillId?: string; plannedDate: string }[];
  }[];
  /** True when more sessions exist than were returned. */
  truncated: boolean;
}

// ── GET /api/v1/mentor/reviews, POST /api/v1/mentor/reviews/{id} ────────
/** B6: open mentor review requests, for mentors only. A username or pseudonym, never an email. */
export interface MentorQueueItem {
  requestId: number;
  requestedAt: string;
  learner: string;
  skillId: string;
  skillTitle: string;
  lessonId: string;
  lessonTitle: string;
  note: string | null;
  ownRequest: boolean;
  attempts: number;
  answered: number;
  correct: number;
  explanation: Record<string, string> | null;
  previous: { decision: "demonstrated" | "not_yet"; feedback: string; decidedAt: string }[];
}

export interface MentorQueueResponse {
  requests: MentorQueueItem[];
}

export interface MentorDecisionRequest {
  decision: "demonstrated" | "not_yet";
  feedback: string;
}

// ── GET /api/v1/me/journal ──────────────────────────────────────────────
export interface JournalEntry {
  sessionId: string;
  date: string;
  skillId: string;
  lessonId: string;
  title: string;
  explanation: Partial<Record<"what" | "how" | "problem" | "learned", string>>;
  notes: { blockId: string; text: string }[];
  reflection: string | null;
}
export interface JournalResponse {
  entries: JournalEntry[];
  /** Reflections from sessions without a lesson explanation (review-only days). */
  reflections: { sessionId: string; date: string; text: string }[];
}

// ── GET /api/v1/lessons/:id ─────────────────────────────────────────────
export interface LessonResponse {
  lesson: PublicLesson;
  script: PlayerScript;
}

// ── POST /api/v1/me/sessions/:sessionId/checks ──────────────────────────
export interface CheckRequest {
  lessonId: string;
  lessonVersion: string;
  checkId: string;
  optionId: string;
}
/** Feedback for the chosen option; explanation and answer only when right or after 2 tries. */
export type CheckResponse = CheckResult & { attempt: number; revealed: boolean };

// ── PUT /api/v1/me/sessions/:sessionId/evidence/:blockId ────────────────
export interface EvidenceRequest {
  clientEventId: string;
  kind: "exercise" | "checklist" | "flashcards" | "project" | "self_recall";
  /** Criteria ticked, checklist items done or flashcards rated. Self-assessed, never mastery. */
  itemsDone: number;
  note?: string;
}

// ── PUT /api/v1/me/sessions/:sessionId/reflection ───────────────────────
export interface ReflectionRequest {
  clientEventId: string;
  text: string;
}

// ── POST /api/v1/me/sessions/:sessionId/complete ────────────────────────
/** No "done" flag, score or duration: the server checks the evidence against the issued session. */
export interface CompleteRequest {
  clientEventId: string;
}
export type CompleteResponse =
  | {
      status: "completed";
      replayed: boolean;
      /** Part B: skills demonstrated by this completion (empty on a replay). */
      demonstrated?: string[];
      /** Part B: reviews this session closed, and whether each was recalled. */
      reviews?: { skillId: string; recalled: boolean }[];
    }
  | { status: "incomplete"; missing: string[] };

// ── POST /api/v1/me/study-time (informational only, never evidence) ──────
export interface StudyTimeRequest {
  clientEventId: string;
  sessionId: string | null;
  localDate: string;
  activeSeconds: number;
  source: "web" | "mobile";
}

// ── GET /api/v1/me/progress ─────────────────────────────────────────────
/** Completion, consistency and proficiency stay separate; none implies mastery. */
export interface ProgressResponse {
  completion: { sessionsCompleted: number; sessionsScheduledToDate: number; lessonsCompleted: number };
  consistency: { activeDaysLast28: number; studyDaysLast28: number };
  milestones: { month: number; milestone: string; date: string; checkedIn: boolean }[];
  /** Part B: the four signals, kept separate. Completion never implies mastery. */
  mastery?: { demonstrated: number; credited: number; practiseAgain: number; needsMentorReview: number; totalSkills: number };
  recall?: { answered: number; correctFirstTry: number; last28Answered: number; last28Correct: number };
  reviews?: { due: number; refreshDue: number; nextDue: string | null };
  behindDays?: number;
}

// ── GET /api/v1/me/reviews?from=&to= ────────────────────────────────────
export interface ReviewItem {
  skillId: string;
  lessonId: string;
  lessonVersion: string;
  dueDate: string;
  offsetDays: number;
  status: "due" | "done" | "skipped";
}

// ── POST /api/v1/me/sync ────────────────────────────────────────────────
/** Offline queue, applied in order. Each event is idempotent by its clientEventId. */
export type SyncEvent =
  | { clientEventId: string; createdAt: string; kind: "check_answer"; sessionId: string; body: CheckRequest }
  | { clientEventId: string; createdAt: string; kind: "exercise_evidence"; sessionId: string; blockId: string; body: Omit<EvidenceRequest, "clientEventId"> }
  | { clientEventId: string; createdAt: string; kind: "reflection"; sessionId: string; body: Omit<ReflectionRequest, "clientEventId"> }
  | { clientEventId: string; createdAt: string; kind: "study_time"; body: Omit<StudyTimeRequest, "clientEventId"> }
  | { clientEventId: string; createdAt: string; kind: "complete_session"; sessionId: string };

export const MAX_SYNC_EVENTS = 50;

export interface SyncRequest {
  deviceId: string;
  events: SyncEvent[];
}

export interface SyncResponse {
  results: { clientEventId: string; status: "applied" | "replayed" | "rejected"; code?: ApiErrorCode }[];
  /** The authoritative state after applying the batch. */
  today: TodayResponse;
}

// ── B7: AI Learning Mentor overlay (/api/v1/me/ai-mentor/*) ─────────────
// Nothing is stored: the conversation lives in the browser tab and is sent, bounded, with each
// question. The lesson context is resolved on the server from a session the learner owns.

export interface AiMentorLessonContext {
  id: string;
  title: string;
  moduleTitle: string;
  objectives: string[];
  status: "preview" | "reviewed";
}

/** GET /api/v1/me/ai-mentor/context?sessionId&lessonId&stepId (all optional together). */
export interface AiMentorContextResponse {
  lesson: AiMentorLessonContext | null;
  /** The named step holds a graded question: the mentor gives hints only. */
  assessmentStep: boolean;
  suggestions: string[];
}

export interface AiMentorMessage {
  role: "user" | "assistant";
  content: string;
}

/** POST /api/v1/me/ai-mentor/messages. Messages alternate, starting and ending with the learner. */
export interface AiMentorMessagesRequest {
  messages: AiMentorMessage[];
  context?: { sessionId: string; lessonId: string; stepId?: string };
}

export interface AiMentorMessagesResponse {
  answer: string;
  /** The answer hit the output cap. */
  cutShort: boolean;
}
