/**
 * Turns a day composition into the session's PlayerScript (Phase 02B.2 Part B, B3).
 * Order: Recall → (Practise again) → Learn → Practice → Explain → Reflect. Public shapes only:
 * recall questions carry no answer or explanation; a corrective explanation appears only for a
 * question this learner already answered (its answer was revealed then, so it can never count
 * again). Pure; server-side use (it reads the lesson library through the lookup it's given).
 */
import { explainPromptsFor, toPublicBlock, type KnowledgeCheckBlock, type LessonContent } from "../content/model";
import type { Plan, PlanTask } from "../curriculum/types";
import { blocksForTask, STEP_TITLE, stageOf } from "../microlearning/assemble";
import { stageTotals, type PlayerBlock, type PlayerScript, type PlayerStep, type RecallCheckPlayerBlock } from "../microlearning/player";
import { EXPLAIN_MINUTES, MASTERY_MINUTES, PROGRESSION_VERSION, type ComposedQuestion, type DayComposition, type LessonLookup } from "./compose";

/**
 * A skill id as part of a block or step id. Skill ids contain dots ("ai.limits"); the saved
 * session routes accept block ids of lowercase letters, digits and hyphens only
 * (persistence/parse.ts `isBlockId`), so a dot would make the block unanswerable.
 */
function idPart(skillId: string): string {
  return skillId.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
}

function recallBlock(id: string, lesson: LessonContent, skillId: string, question: ComposedQuestion, purpose: "mastery" | "review", context: string, reviewId?: number): RecallCheckPlayerBlock {
  return {
    type: "recall_check",
    id,
    purpose,
    skillId,
    lessonId: lesson.id,
    lessonVersion: lesson.version,
    checkId: question.check.id,
    ...(reviewId !== undefined ? { reviewId } : {}),
    context,
    question: question.check.question,
    options: question.check.options.map((option) => ({ id: option.id, text: option.text })),
    fresh: question.fresh,
  };
}

function corrective(check: KnowledgeCheckBlock, id: string): PlayerBlock {
  const answer = check.options.find((option) => option.id === check.answer)?.text ?? "";
  return { type: "text", id, heading: `Revisit: ${check.question}`, paragraphs: [`The answer: ${answer}`, check.explanation] } as PlayerBlock;
}

export function buildComposedScript(plan: Plan, composition: DayComposition, lessons: LessonLookup): PlayerScript | null {
  if (composition.empty) return null;
  const { date, format } = composition;
  const steps: PlayerStep[] = [];

  // Recall first.
  if (composition.recall.length) {
    const blocks = composition.recall.flatMap((item) =>
      item.questions.map((question, index) =>
        recallBlock(`${date}-recall-${idPart(item.skillId)}-${index + 1}`, item.lesson, item.skillId, question, "review", item.kind === "last_lesson" ? `From your last lesson: ${item.lesson.title}` : `Review: ${item.lesson.title}`, item.reviewId),
      ),
    );
    steps.push({ id: `${date}-recall`, stage: "recall", title: "Recall: start with what you remember", minutes: composition.minutes.recall, blocks });
  }

  // Remediation: corrective explanations, summary, a worked example, unseen questions, optional practice.
  const fix = composition.remediation;
  if (fix) {
    const prefix = `${date}-again-${idPart(fix.skillId)}`;
    const example = fix.lesson.sections.flatMap((section) => section.blocks).find((block) => block.type === "worked_example");
    const exercise = fix.lesson.sections.flatMap((section) => section.blocks).find((block) => block.type === "exercise");
    const blocks: PlayerBlock[] = [
      { type: "callout", id: `${prefix}-why`, tone: "tip", text: `Your last check on this lesson didn't show the understanding yet (attempt ${fix.attempt - 1}). Your completion is kept. Go through the points below, then try ${fix.questions.length} questions you haven't seen.` } as PlayerBlock,
      ...fix.missed.map((check, index) => corrective(check, `${prefix}-missed-${index + 1}`)),
      { type: "summary", id: `${prefix}-summary`, title: `Key points: ${fix.lesson.title}`, points: fix.lesson.summary },
      ...(example ? [{ ...toPublicBlock(example, fix.lesson), id: `${prefix}-${example.id}` } as PlayerBlock] : []),
      ...fix.questions.map((question, index) => recallBlock(`${prefix}-check-${index + 1}`, fix.lesson, fix.skillId, question, "mastery", `Check your understanding: ${fix.lesson.title}`)),
    ];
    if (fix.advise) blocks.push({ type: "callout", id: `${prefix}-advice`, tone: "tip", text: "This lesson has taken a few tries. Rereading it, or asking the AI Mentor to explain it differently, can help. The Mentor's answers are advice; they don't grade you." } as PlayerBlock);
    steps.push({ id: prefix, stage: "practice", title: `Practise again: ${fix.lesson.title}`, minutes: composition.minutes.remediation, lessonId: fix.lesson.id, blocks });
    if (exercise) steps.push({ id: `${prefix}-practice`, stage: "practice", title: `Try it again (optional): ${fix.lesson.title}`, minutes: 0, optional: true, lessonId: fix.lesson.id, blocks: [{ ...toPublicBlock(exercise, fix.lesson), id: `${prefix}-${exercise.id}` } as PlayerBlock] });
  }

  // A lesson finished last session without room for its check: Show what you understood comes first.
  for (const check of composition.mastery.filter((entry) => entry.standalone)) {
    const prefix = `${date}-show-${idPart(check.skillId)}`;
    steps.push({
      id: prefix,
      stage: "practice",
      title: `Show what you understood: ${check.lesson.title}`,
      minutes: MASTERY_MINUTES + EXPLAIN_MINUTES[format],
      lessonId: check.lesson.id,
      blocks: [
        { type: "callout", id: `${prefix}-why`, tone: "tip", text: "You finished this lesson's practice last session. These questions and your explanation complete it." } as PlayerBlock,
        ...check.questions.map((question, index) => recallBlock(`${prefix}-mastery-${index + 1}`, check.lesson, check.skillId, question, "mastery", `Check your understanding: ${check.lesson.title}`)),
        {
          type: "explanation",
          id: `${prefix}-explain`,
          skillId: check.skillId,
          lessonId: check.lesson.id,
          title: `Explain your work: ${check.lesson.title}`,
          prompts: explainPromptsFor(check.lesson).map((prompt) => ({ id: prompt.id, prompt: prompt.prompt, minLength: prompt.minLength })),
        },
      ],
    });
  }

  // New work, then the mastery check and Explain step right after each finished lesson.
  const finishing = new Map(composition.mastery.filter((check) => !check.standalone).map((check) => [check.skillId, check]));
  const standalone = new Set(composition.mastery.filter((check) => check.standalone).map((check) => check.skillId));
  const explaining = new Map(composition.explain.filter((lesson) => !standalone.has(lesson.skillId)).map((lesson) => [lesson.skillId, lesson]));
  const recommended = new Map(composition.recommendedAfter.map((entry) => [entry.skillId, entry.after]));
  const titleOf = (id: string) => plan.skills.find((skill) => skill.skillId === id)?.title ?? id;
  for (const task of composition.tasks) {
    const lesson = task.skillId ? lessons.forSkill(task.skillId) : undefined;
    const part = task.part ? ` (part ${task.part.index} of ${task.part.of})` : "";
    const blocks = blocksForTask(task, plan, lessons, date);
    const after = task.skillId ? recommended.get(task.skillId) : undefined;
    if (after?.length && task.kind === "lesson") blocks.unshift({ type: "callout", id: `${task.id}-guided`, tone: "tip", text: `Recommended after: ${after.map(titleOf).join(", ")}. This lesson is in preview, so it doesn't wait for your check on that lesson.` } as PlayerBlock);
    steps.push({ id: task.id, stage: stageOf(task), title: `${STEP_TITLE[task.kind](task)}${part}`, minutes: task.minutes, ...(lesson ? { lessonId: lesson.id } : {}), blocks });
    const skillId = (task as PlanTask).skillId;
    if (task.kind !== "practice" || !skillId) continue;
    const mastery = finishing.get(skillId);
    const explainLesson = explaining.get(skillId);
    if (!mastery && !explainLesson) continue;
    const finalBlocks: PlayerBlock[] = [];
    if (mastery) finalBlocks.push(...mastery.questions.map((question, index) => recallBlock(`${task.id}-mastery-${index + 1}`, mastery.lesson, skillId, question, "mastery", `Check your understanding: ${mastery.lesson.title}`)));
    if (explainLesson) {
      finalBlocks.push({
        type: "explanation",
        id: `${task.id}-explain`,
        skillId,
        lessonId: explainLesson.id,
        title: `Explain your work: ${explainLesson.title}`,
        prompts: explainPromptsFor(explainLesson).map((prompt) => ({ id: prompt.id, prompt: prompt.prompt, minLength: prompt.minLength })),
      });
    }
    steps.push({ id: `${task.id}-show`, stage: "practice", title: `Show what you understood: ${(mastery?.lesson ?? explainLesson)?.title ?? ""}`, minutes: (mastery ? MASTERY_MINUTES : 0) + (explainLesson ? EXPLAIN_MINUTES[format] : 0), lessonId: (mastery?.lesson ?? explainLesson)?.id, blocks: finalBlocks });
  }

  const dayLessons = composition.tasks.map((task) => (task.skillId ? lessons.forSkill(task.skillId) : undefined)).filter((lesson): lesson is LessonContent => Boolean(lesson));
  const reflectLesson = dayLessons[0] ?? fix?.lesson ?? composition.mastery[0]?.lesson ?? composition.recall[0]?.lesson;
  steps.push({ id: `${date}-reflect`, stage: "reflect", title: "Reflect", minutes: composition.minutes.reflect, blocks: [{ type: "reflection", id: `${date}-reflection`, prompt: reflectLesson?.reflection.prompt ?? "What did you remember today, and where will you use it?", minLength: 20 }] });

  const notes: string[] = [];
  if (composition.deferredReviews) notes.push(`${composition.deferredReviews} more ${composition.deferredReviews === 1 ? "review is" : "reviews are"} due; ${composition.deferredReviews === 1 ? "it moves" : "they move"} to your next session.`);
  if (composition.locked.length) notes.push(`Waiting for a check you haven't passed yet: ${composition.locked.map((entry) => `${titleOf(entry.skillId)} (after ${entry.lockedBy.map(titleOf).join(", ")})`).join("; ")}.`);
  if (composition.checkNextSession.length) notes.push(`Today's practice fills the session, so the check on ${composition.checkNextSession.map(titleOf).join(", ")} opens your next session.`);
  if (composition.behindDays) notes.push(`You're about ${composition.behindDays} study ${composition.behindDays === 1 ? "day" : "days"} behind your roadmap. Your progress is kept; this session continues where you stopped.`);
  const outlines = steps.flatMap((step) => step.blocks).filter((block) => block.type === "unavailable").length;
  if (outlines) notes.push(`${outlines} of today's ${outlines === 1 ? "activity is an outline" : "activities are outlines"}: the lesson isn't written yet, so there's nothing to play for it.`);

  return {
    id: `session:${plan.trackId}:${date}:${PROGRESSION_VERSION}:${plan.versions.lessons}`,
    kind: "session",
    title: plan.session ? `${plan.session.name}: ${plan.session.minutes}-minute session` : "Today's session",
    description: dayLessons[0]?.objectives[0] ?? (fix ? `Practise ${fix.lesson.title} again.` : composition.mastery[0] ? `Show what you understood: ${composition.mastery[0].lesson.title}.` : "Recall what you've learned."),
    objectives: [...new Set(dayLessons.flatMap((lesson) => lesson.objectives))].slice(0, 3),
    minutes: steps.reduce((sum, step) => sum + step.minutes, 0),
    stages: stageTotals(steps.filter((step) => !step.optional)),
    steps,
    summary: [...new Set(dayLessons.flatMap((lesson) => lesson.summary))].slice(0, 5),
    completion: [
      "Every required activity done: recall questions answered, checks answered, exercises ticked, your work explained and the reflection written.",
      "Completing a session and demonstrating a lesson are separate: a lesson is demonstrated when you get at least 2 of 3 new questions right first time and have explained your work.",
      "Time spent alone doesn't count; the activities do.",
    ],
    notes,
    composition: {
      version: composition.version,
      recall: composition.recall.map((item) => ({ skillId: item.skillId, title: item.lesson.title, kind: item.kind, overdueDays: item.overdueDays, safety: item.safety })),
      deferredReviews: composition.deferredReviews,
      remediation: fix ? { skillId: fix.skillId, title: fix.lesson.title, attempt: fix.attempt } : null,
      locked: composition.locked.map((entry) => ({ skillId: entry.skillId, title: titleOf(entry.skillId), lockedBy: entry.lockedBy.map((id) => ({ skillId: id, title: titleOf(id) })) })),
      behindDays: composition.behindDays,
    },
  };
}
