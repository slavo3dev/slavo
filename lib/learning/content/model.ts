/**
 * Shared lesson content model (Phase 01D). Platform-independent: plain data
 * and pure functions only, with no React, Next.js or React Native imports,
 * so the web player and a future mobile app render the same lessons.
 *
 * A lesson teaches one skill from the curriculum skill graph. Its sections
 * are tagged with the session stage they belong to (Learn or Practice); its
 * flashcards serve the Recall stage and spaced reviews; its reflection
 * prompt serves the Reflect stage. Knowledge-check answers and feedback stay
 * on the server: clients get `toPublicLesson`, and check answers through the
 * lesson-check API.
 */
import type { SessionMinutes } from "../microlearning/sessions";

export const CONTENT_MODEL_VERSION = "content-model.2026-12-27.1";

/** `preview`: written, awaiting the content owner's review. `reviewed`: approved. */
export type ContentStatus = "preview" | "reviewed";

/**
 * Marks invented material so clients can label it. Public: it reaches clients.
 * `fictional`: invented people, companies, products or scenarios.
 * `hypothetical`: an invented figure or claim used as something to check,
 * such as an overstated AI claim. A block holding both uses `hypothetical`
 * when checking the invented claim is its point. Set it on every block that
 * contains invented people, companies, figures or claims.
 */
export type Illustration = "fictional" | "hypothetical";
export const ILLUSTRATIONS: readonly Illustration[] = ["fictional", "hypothetical"];

export interface TextBlock {
  type: "text";
  id: string;
  heading?: string;
  paragraphs: string[];
  illustration?: Illustration;
}

export interface WorkedExampleBlock {
  type: "worked_example";
  id: string;
  title: string;
  scenario: string;
  steps: string[];
  takeaway: string;
  illustration?: Illustration;
}

/** Only in technical lessons (a skill that requires coding). */
export interface CodeBlock {
  type: "code";
  id: string;
  language: string;
  code: string;
  caption: string;
}

export interface CalloutBlock {
  type: "callout";
  id: string;
  tone: "safety" | "tip";
  text: string;
  illustration?: Illustration;
}

/** What a learner may submit as practical evidence for an exercise (Phase 02B.2 Part B). */
export type EvidenceKind = "text" | "code" | "link";
export const EVIDENCE_KINDS: readonly EvidenceKind[] = ["text", "code", "link"];

/** A hands-on task. Self-assessed against `criteria`; never auto-graded. */
export interface ExerciseBlock {
  type: "exercise";
  id: string;
  title: string;
  instructions: string;
  steps: string[];
  criteria: string[];
  /** Evidence the learner may submit; defaults to text and link (plus code in technical lessons). */
  evidence?: EvidenceKind[];
  illustration?: Illustration;
}

export function evidenceKindsFor(block: Pick<ExerciseBlock, "evidence">, technical: boolean): EvidenceKind[] {
  if (block.evidence?.length) return block.evidence.filter((kind) => kind !== "code" || technical);
  return technical ? ["text", "code", "link"] : ["text", "link"];
}

export interface KnowledgeCheckOption {
  id: string;
  text: string;
  /** Shown after this option is chosen: why it is or isn't right. */
  feedback: string;
}

/** Single-answer question. `answer`, `feedback` and `explanation` never reach the client. */
export interface KnowledgeCheckBlock {
  type: "knowledge_check";
  id: string;
  question: string;
  options: KnowledgeCheckOption[];
  answer: string;
  explanation: string;
  /** Set when the question's scenario is invented. */
  illustration?: Illustration;
}

export type LearnBlock = TextBlock | WorkedExampleBlock | CodeBlock | CalloutBlock;
export type PracticeBlock = ExerciseBlock | KnowledgeCheckBlock | CalloutBlock | TextBlock;
export type LessonBlock = LearnBlock | PracticeBlock;

export interface LessonSection {
  id: string;
  stage: "learn" | "practice";
  title: string;
  /** Estimated minutes. Learn sections add up to the skill's learn minutes; practice sections to its practice minutes. */
  minutes: number;
  blocks: LessonBlock[];
}

/**
 * One of the four Explain prompts (doc 20 §3): what you did, how it works, what problem it
 * solves, what you learned. Lessons use the defaults unless they need lesson-specific wording.
 */
export interface ExplainPrompt {
  id: "what" | "how" | "problem" | "learned";
  prompt: string;
  minLength: number;
}

export const DEFAULT_EXPLAIN_PROMPTS: readonly ExplainPrompt[] = [
  { id: "what", prompt: "What did you do? Describe the task and what you produced.", minLength: 20 },
  { id: "how", prompt: "How does it work? Explain the steps or the idea behind your result.", minLength: 20 },
  { id: "problem", prompt: "What problem does it solve, at work or for your goal?", minLength: 20 },
  { id: "learned", prompt: "What did you learn, and what would you do differently next time?", minLength: 20 },
];

/** Recall questions a lesson needs before it can be `reviewed` (owner decision 4, doc 20 §0). */
export const RECALL_FOR_REVIEWED = 9;
/** Recall questions a lesson needs before mastery can be checked at all. */
export const RECALL_MIN_PLAYABLE = 3;

export interface Flashcard {
  id: string;
  prompt: string;
  answer: string;
}

export interface LessonContent {
  id: string;
  /** `yyyy-mm-dd.n`; bump on any change to the lesson's text or checks. */
  version: string;
  status: ContentStatus;
  title: string;
  description: string;
  /** The curriculum skill this lesson teaches; plan tasks for the skill play this lesson. */
  skillId: string;
  module: { id: string; title: string; trackIds: string[] };
  /** Position within the module. */
  order: number;
  objectives: string[];
  /** True only for lessons whose skill requires coding; only these may contain code blocks. */
  technical: boolean;
  sections: LessonSection[];
  /** Recall prompts for the Recall stage and spaced reviews (self-rated, formative). */
  flashcards: Flashcard[];
  /**
   * Server-graded recall and mastery questions (Phase 02B.2 Part B), separate from the
   * practice checks, whose answers a learner may already have seen. Never sent to clients
   * with answers, never checkable through the open preview check API.
   */
  recall?: KnowledgeCheckBlock[];
  /** Lesson-specific Explain prompts; `DEFAULT_EXPLAIN_PROMPTS` when absent. */
  explain?: ExplainPrompt[];
  reflection: { prompt: string; minLength: number };
  summary: string[];
  /** Practical completion criteria. Elapsed time never counts as completion. */
  completion: string[];
  /** Days after practice when the flashcards should be reviewed again. */
  review: { offsetsDays: number[] };
  safetyNote?: string;
}

// ── Public (client) shape ───────────────────────────────────────────────

export interface PublicKnowledgeCheckBlock {
  type: "knowledge_check";
  /** Unique within a player script (session scripts prefix it). */
  id: string;
  /** The check's id within its lesson, for the lesson-check API. */
  checkId: string;
  lessonId: string;
  lessonVersion: string;
  question: string;
  options: { id: string; text: string }[];
  illustration?: Illustration;
}

export type PublicLessonBlock = Exclude<LessonBlock, KnowledgeCheckBlock> | PublicKnowledgeCheckBlock;

export interface PublicLessonSection extends Omit<LessonSection, "blocks"> {
  blocks: PublicLessonBlock[];
}

/** Recall questions are left out entirely: they reach clients only inside issued sessions. */
export interface PublicLesson extends Omit<LessonContent, "sections" | "recall"> {
  sections: PublicLessonSection[];
}

export function toPublicBlock(block: LessonBlock, lesson: Pick<LessonContent, "id" | "version">): PublicLessonBlock {
  if (block.type !== "knowledge_check") return block;
  return {
    type: "knowledge_check",
    id: block.id,
    checkId: block.id,
    lessonId: lesson.id,
    lessonVersion: lesson.version,
    question: block.question,
    options: block.options.map(({ id, text }) => ({ id, text })),
    ...(block.illustration ? { illustration: block.illustration } : {}),
  };
}

/** Strips knowledge-check answers, per-option feedback and explanations. `illustration` labels pass through. */
export function toPublicLesson(lesson: LessonContent): PublicLesson {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { recall, ...rest } = lesson;
  return { ...rest, sections: lesson.sections.map((section) => ({ ...section, blocks: section.blocks.map((block) => toPublicBlock(block, lesson)) })) };
}

export function explainPromptsFor(lesson: Pick<LessonContent, "explain">): readonly ExplainPrompt[] {
  return lesson.explain?.length ? lesson.explain : DEFAULT_EXPLAIN_PROMPTS;
}

/** A recall question by id. Server-only use: graded by the database, never by the preview API. */
export function findRecallCheck(lesson: LessonContent, checkId: string): KnowledgeCheckBlock | undefined {
  return lesson.recall?.find((check) => check.id === checkId);
}

export function stageMinutes(lesson: Pick<LessonContent, "sections">, stage: "learn" | "practice"): number {
  return lesson.sections.filter((section) => section.stage === stage).reduce((sum, section) => sum + section.minutes, 0);
}

/** The shortest session that holds the whole lesson (Learn + Practice) in one sitting, if any. */
export function sessionToFinish(lesson: Pick<LessonContent, "sections">): SessionMinutes | null {
  const total = stageMinutes(lesson, "learn") + stageMinutes(lesson, "practice");
  return total <= 9 ? 12 : total <= 18 ? 24 : total <= 37 ? 45 : null;
}

// ── Answer checking ─────────────────────────────────────────────────────

export interface CheckResult {
  correct: boolean;
  feedback: string;
  /** Given once the answer is right, or after `REVEAL_AFTER_ATTEMPTS` wrong answers. */
  explanation?: string;
  correctOptionId?: string;
}

export const REVEAL_AFTER_ATTEMPTS = 2;

/** A practice check by id. Recall questions are deliberately not found here. */
export function findCheck(lesson: LessonContent, blockId: string): KnowledgeCheckBlock | undefined {
  for (const section of lesson.sections) for (const block of section.blocks) if (block.type === "knowledge_check" && block.id === blockId) return block;
  return undefined;
}

/** Formative feedback for one knowledge check. `attempt` counts from 1. */
export function checkAnswer(check: KnowledgeCheckBlock, optionId: string, attempt: number): CheckResult | null {
  const option = check.options.find((entry) => entry.id === optionId);
  if (!option) return null;
  const correct = optionId === check.answer;
  if (correct) return { correct, feedback: option.feedback, explanation: check.explanation, correctOptionId: check.answer };
  if (attempt >= REVEAL_AFTER_ATTEMPTS) return { correct, feedback: option.feedback, explanation: check.explanation, correctOptionId: check.answer };
  return { correct, feedback: option.feedback };
}

// ── Validation ──────────────────────────────────────────────────────────

export interface LessonValidationContext {
  /** Skill graph lookup: learn/practice minutes, coding flag and the lesson it references. */
  skill: (id: string) => { minutes: { learn: number; practice: number }; requiresCoding: boolean; resources: { kind: "lesson"; lessonId: string }[] } | undefined;
  trackIds: readonly string[];
}

const ID = /^[a-z0-9][a-z0-9-]*$/;
const VERSION = /^\d{4}-\d{2}-\d{2}\.\d+$/;
const LINK = /https?:\/\/|www\.|\]\(/i;

/**
 * Figures that read as statistics or measured results, so an invented one
 * must carry `illustration`:
 * - a percentage: "40%", "13 percent", "13 per cent";
 * - a time saving: "19 minutes saved", "saved 19 minutes", "3 hours faster";
 * - a multiplier: "2x faster", "3 times more".
 * Deliberately narrow: plain counts and ranges ("2–5 items", "under 100
 * words", "about 25 minutes", "60-minute limit") don't match. Exercises are
 * exempt because their figures describe the learner's own work; an exercise
 * built on invented data is labelled by hand.
 */
const NUMBER = String.raw`\d+(?:[.,]\d+)*`;
const STATISTIC = new RegExp(
  [
    String.raw`${NUMBER}\s*(?:%|percent\b|per cent\b)`,
    String.raw`${NUMBER}\s*(?:hours?|hrs?|minutes?|mins?)\s+(?:saved|faster|quicker|less|shorter)\b`,
    String.raw`\b(?:sav(?:e|es|ed|ing)|cut(?:s|ting)?)\s+(?:about\s+|around\s+|roughly\s+|over\s+)?${NUMBER}\s*(?:hours?|hrs?|minutes?|mins?)\b`,
    String.raw`${NUMBER}\s*(?:x|times)\s+(?:faster|quicker|more|cheaper|better|as\s+fast)\b`,
  ].join("|"),
  "i",
);

/** True when a string states a figure that reads as a statistic or measured result. */
export function statesStatistic(text: string): boolean {
  return STATISTIC.test(text);
}

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => strings(entry, out));
  else if (value && typeof value === "object") Object.values(value).forEach((entry) => strings(entry, out));
  return out;
}

const LEARN_TYPES = new Set(["text", "worked_example", "code", "callout"]);
const PRACTICE_TYPES = new Set(["exercise", "knowledge_check", "callout", "text"]);

const normalized = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function validateCheck(block: KnowledgeCheckBlock, at: (message: string) => void) {
  const optionIds = block.options.map((option) => option.id);
  if (block.options.length < 3 || block.options.length > 4) at(`check ${block.id} needs three or four options`);
  if (new Set(optionIds).size !== optionIds.length) at(`check ${block.id} has duplicate options`);
  if (!optionIds.includes(block.answer)) at(`check ${block.id} answer isn't an option`);
  if (block.options.some((option) => !option.text.trim() || !option.feedback.trim())) at(`check ${block.id} needs text and feedback for every option`);
  if (!block.explanation.trim()) at(`check ${block.id} needs an explanation`);
}

/** Returns every problem with a lesson; empty when it's valid. */
export function validateLesson(lesson: LessonContent, context: LessonValidationContext): string[] {
  const problems: string[] = [];
  const at = (message: string) => problems.push(`${lesson.id}: ${message}`);
  if (!ID.test(lesson.id)) at("id must be lowercase kebab-case");
  if (!VERSION.test(lesson.version)) at("version must look like 2026-12-20.1");
  if (lesson.status !== "preview" && lesson.status !== "reviewed") at("unknown status");
  if (!lesson.title.trim() || !lesson.description.trim()) at("needs a title and description");
  if (!lesson.module.trackIds.length || lesson.module.trackIds.some((id) => !context.trackIds.includes(id))) at("module tracks must exist");
  if (lesson.objectives.length < 1 || lesson.objectives.length > 3) at("needs one to three objectives");

  const skill = context.skill(lesson.skillId);
  if (!skill) at(`unknown skill ${lesson.skillId}`);
  else {
    if (!skill.resources.some((resource) => resource.lessonId === lesson.id)) at(`skill ${lesson.skillId} doesn't reference this lesson`);
    if (stageMinutes(lesson, "learn") !== skill.minutes.learn) at(`learn sections add up to ${stageMinutes(lesson, "learn")} min; the skill plans ${skill.minutes.learn}`);
    if (stageMinutes(lesson, "practice") !== skill.minutes.practice) at(`practice sections add up to ${stageMinutes(lesson, "practice")} min; the skill plans ${skill.minutes.practice}`);
    if (lesson.technical && !skill.requiresCoding) at("only lessons for coding skills may be technical");
  }

  const ids = new Set<string>();
  const unique = (id: string, what: string) => {
    if (!ID.test(id)) at(`${what} id "${id}" must be kebab-case`);
    if (ids.has(id)) at(`duplicate id ${id}`);
    ids.add(id);
  };
  let seenPractice = false;
  let examples = 0;
  let exercises = 0;
  let checks = 0;
  for (const section of lesson.sections) {
    unique(section.id, "section");
    if (!Number.isInteger(section.minutes) || section.minutes < 1) at(`section ${section.id} needs whole minutes`);
    if (!section.blocks.length) at(`section ${section.id} is empty`);
    if (section.stage === "practice") seenPractice = true;
    else if (seenPractice) at("learn sections must come before practice sections");
    for (const block of section.blocks) {
      unique(block.id, "block");
      const illustration = "illustration" in block ? block.illustration : undefined;
      if (illustration !== undefined && !ILLUSTRATIONS.includes(illustration)) at(`block ${block.id} has an unknown illustration label`);
      if (block.type === "code" && "illustration" in block) at(`code block ${block.id} can't carry an illustration label`);
      if (block.type !== "exercise" && block.type !== "code" && !illustration && strings(block).some(statesStatistic)) at(`block ${block.id} states a figure; label it with illustration "fictional" or "hypothetical", or reword it`);
      if (!(section.stage === "learn" ? LEARN_TYPES : PRACTICE_TYPES).has(block.type)) at(`${block.type} isn't allowed in a ${section.stage} section`);
      if (block.type === "worked_example") {
        examples += 1;
        if (block.steps.length < 2) at(`example ${block.id} needs at least two steps`);
      }
      if (block.type === "code" && !lesson.technical) at("code blocks belong only in technical lessons");
      if (block.type === "exercise") {
        exercises += 1;
        if (block.steps.length < 2) at(`exercise ${block.id} needs at least two steps`);
        if (block.criteria.length < 1) at(`exercise ${block.id} needs criteria`);
      }
      if (block.type === "knowledge_check") {
        checks += 1;
        validateCheck(block, at);
      }
      if (block.type === "exercise" && block.evidence) {
        if (!block.evidence.length || block.evidence.some((kind) => !EVIDENCE_KINDS.includes(kind))) at(`exercise ${block.id} has unknown evidence kinds`);
        if (block.evidence.includes("code") && !lesson.technical) at(`exercise ${block.id} asks for code in a non-technical lesson`);
      }
      if (block.type === "text" && !block.paragraphs.length) at(`text ${block.id} is empty`);
    }
  }
  if (!lesson.sections.some((section) => section.stage === "learn")) at("needs a learn section");
  if (!seenPractice) at("needs a practice section");
  if (examples < 1) at("needs a worked example");
  if (exercises < 1) at("needs an interactive exercise");
  if (checks < 2 || checks > 5) at(`needs two to five knowledge checks (has ${checks})`);
  if (lesson.flashcards.length < 3 || lesson.flashcards.length > 6) at("needs three to six flashcards");
  lesson.flashcards.forEach((card) => unique(card.id, "flashcard"));
  if (!lesson.reflection.prompt.trim() || lesson.reflection.minLength < 20 || lesson.reflection.minLength > 200) at("needs a reflection prompt with a 20–200 character minimum");
  if (lesson.summary.length < 2 || lesson.summary.length > 5) at("needs two to five summary points");
  if (lesson.completion.length < 2 || lesson.completion.length > 5) at("needs two to five completion criteria");
  // Recall pools (doc 20 §0, decision 4): independent of the practice checks.
  const recall = lesson.recall ?? [];
  const practiceQuestions = new Set(lesson.sections.flatMap((section) => section.blocks).filter((block): block is KnowledgeCheckBlock => block.type === "knowledge_check").map((block) => normalized(block.question)));
  const recallQuestions = new Set<string>();
  for (const check of recall) {
    unique(check.id, "recall");
    if (!check.id.startsWith("recall-")) at(`recall ${check.id} must start with "recall-"`);
    validateCheck(check, at);
    if (!check.illustration && strings(check).some(statesStatistic)) at(`recall ${check.id} states a figure; label it with illustration "fictional" or "hypothetical", or reword it`);
    const question = normalized(check.question);
    if (practiceQuestions.has(question)) at(`recall ${check.id} repeats a practice check; recall questions must be independent`);
    if (recallQuestions.has(question)) at(`recall ${check.id} repeats another recall question`);
    recallQuestions.add(question);
  }
  if (lesson.status === "reviewed" && lesson.module.trackIds.includes("ai-from-zero") && recall.length < RECALL_FOR_REVIEWED) at(`a reviewed lesson needs ${RECALL_FOR_REVIEWED} recall questions (has ${recall.length})`);
  if (recall.length > 0 && recall.length < RECALL_MIN_PLAYABLE) at(`needs at least ${RECALL_MIN_PLAYABLE} recall questions, or none`);
  if (lesson.explain) {
    const ids = lesson.explain.map((entry) => entry.id).sort().join(",");
    if (ids !== "how,learned,problem,what") at("explain needs exactly the four prompts: what, how, problem, learned");
    if (lesson.explain.some((entry) => !entry.prompt.trim() || entry.minLength < 10 || entry.minLength > 200)) at("explain prompts need text and a 10–200 character minimum");
  }
  if (!lesson.review.offsetsDays.length || lesson.review.offsetsDays.some((day, index) => day <= (lesson.review.offsetsDays[index - 1] ?? 0))) at("review offsets must be increasing");
  if (strings(lesson).some((text) => LINK.test(text))) at("contains a link; external resources need a curator first");
  return problems;
}
