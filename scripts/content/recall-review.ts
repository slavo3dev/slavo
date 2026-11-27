/**
 * Writes the content owner's review document for the AI From Zero recall questions:
 * docs/slavo-3.0/content-review/21a-recall-question-review.md
 *
 * It contains ANSWER KEYS. It's for the content owner and reviewers only: it lives in the
 * repository's docs (never in public/, never served by the app) and must not be shared with
 * learners. Regenerate after any recall change: node_modules/.bin/jiti scripts/content/recall-review.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { lessonLibrary } from "../../lib/learning/content/lessons";

/**
 * The 18 questions flagged during drafting, all revised in B6 (doc 22a): the original flag and
 * what changed. They stay preview like every other question until the owner approves the lesson.
 */
const REVISED_B6: Record<string, { was: string; change: string }> = {
  "recall-reading-list-title": { was: "Wording: check the scenario is unambiguous.", change: "Says no search was shown and where she looked; asks what to assume, so the \"very new book\" option is clearly weaker. Options balanced." },
  "recall-staff-spreadsheet": { was: "Wording: check the scenario is unambiguous.", change: "Stem asks for the safe way to get layout help instead of \"what does this lesson say\". Correct option shortened; distractors made parallel." },
  "recall-explain-to-colleague": { was: "Check the distractors aren't also defensible.", change: "Stem now says the assistant has no search or file features, so \"finds a web page\" can't be defended. Options balanced." },
  "recall-return-from-leave": { was: "Check the distractors aren't also defensible.", change: "All four options are now quoted requests; the name-only option now includes the illness, so it is clearly unsafe. Options balanced." },
  "recall-renewal-thank-you": { was: "Check the scenario is realistic for a beginner.", change: "One plain request with an invented amount, instead of a two-step scenario. Options balanced." },
  "recall-supplier-terms-differ": { was: "Check the correct option is clearly the best one.", change: "Every option now names one of the three states with a reason; \"keep it in brackets\" replaced by a wrong \"confirmed\" option." },
  "recall-injury-report": { was: "Sensitive topic: check tone and the escalation advice.", change: "Plainer, calmer stem. The correct option and explanation now refer to the organization's incident procedure. Options balanced." },
  "recall-all-four-parts": { was: "Check it tests understanding, not memorising a list.", change: "Four prompts of similar length, each missing a different part except the correct one, so the learner has to analyse each." },
  "recall-sum-wrong-person": { was: "Check the scenario is unambiguous.", change: "Distractors rewritten so none describes a real flaw; options balanced." },
  "recall-every-closure-to-customers": { was: "Check the correct option is clearly the best one.", change: "Distractors made parallel (\"job: check\"); \"drafting\" became \"drafting from scratch\" so it can't be defended. Options balanced." },
  "recall-iter-no-progress": { was: "Check the distractors aren't also defensible.", change: "Added a \"switch tools\" distractor; options balanced; feedback reminds him to leave out confidential details." },
  "recall-ctx-three-kinds-finance": { was: "Long correct option: length may give the answer away.", change: "Correct option shortened; each distractor is now about the same length and lacks a different element." },
  "recall-bias-discount-decision": { was: "Long correct option: length may give the answer away.", change: "Correct option shortened; a rubber-stamp approval distractor added so not every wrong option starts \"Let the AI decide\"." },
  "recall-tools-temporary-chat": { was: "Long correct option; also check the claim about tool settings stays generic.", change: "Correct option shortened; settings described generically (no named tool or provider)." },
  "recall-stop-decision": { was: "Check the correct option is clearly the best one.", change: "Stem says the extra corrections had no single cause, which rules out \"change\" more plainly. Options balanced." },
  "recall-gap-found": { was: "Check the scenario is unambiguous.", change: "Stem says she must decide for today's task; added an \"ask the AI tool\" distractor. Correct option shortened." },
  "recall-unknown-rules": { was: "Check the advice stays general (no invented rules or laws).", change: "Checked: no rules or laws are invented. Long distractor shortened so the correct option isn't singled out." },
  "recall-board-analysis": { was: "Check the scenario is realistic and the answer clearly best.", change: "Correct option shortened; added a vague-footer distractor so \"yes\" alone doesn't give it away." },
};

const afz = lessonLibrary.filter((lesson) => lesson.module.trackIds.includes("ai-from-zero"));
const all = afz.flatMap((lesson) => lesson.recall ?? []);
const revisedFound = all.filter((check) => REVISED_B6[check.id]).length;
const lines: string[] = [];
lines.push("# 21a. AI From Zero recall questions: content review");
lines.push("");
lines.push("> **Private: contains answer keys.** For the content owner and reviewers only. Don't share it with learners, post it, or paste it into AI tools. The app never serves this file; learners only ever see a question and its options, and get the answer after their single attempt.");
lines.push("");
lines.push(`Generated from the lesson library (\`scripts/content/recall-review.ts\`). ${afz.length} lessons, ${all.length} questions, ${revisedFound} of ${Object.keys(REVISED_B6).length} previously flagged questions found (all revised in B6). Every question is **preview** until you approve its lesson.`);
lines.push("");
lines.push("**How to review.** For each question check: one option is clearly best; the others are plausible but wrong; the scenario is realistic and invented (no real people, companies, studies, laws or prices); it tests the lesson's objectives, not trivia; and the explanation teaches. Mark a lesson reviewed by setting its `status` to `\"reviewed\"` (which also turns on hard gating for it) once all nine of its questions pass.");
lines.push("");
lines.push("**Phase 02C (28 Dec).** All 16 lessons moved to version 2026-12-28.1. 89 recall questions and 34 practice checks were reworded so the right option no longer stands out by its length (ids and answer letters unchanged). The question-by-question change list, with reasons, is in [23a](23a-educational-content-review.md).");
lines.push("");
lines.push("**↻ = revised in B6.** These 18 questions were flagged during drafting (vague wording, or a correct option that stood out by length). Each was rewritten in B6; under each one is the original flag and what changed. The questions were drafted with AI-assisted authoring and none is approved yet, so please review them like the rest. The safety-lesson review is in [22a](22a-safety-lesson-review.md).");
lines.push("");
lines.push("## Contents");
lines.push("");
afz.forEach((lesson, index) => lines.push(`${index + 1}. [${lesson.title}](#${index + 1}-${lesson.id}) (${lesson.module.title}, ${(lesson.recall ?? []).length} questions${(lesson.recall ?? []).some((check) => REVISED_B6[check.id]) ? ", ↻" : ""})`));
lines.push("");
afz.forEach((lesson, index) => {
  lines.push(`## ${index + 1}. ${lesson.id}`);
  lines.push("");
  lines.push(`**${lesson.title}** · ${lesson.module.title} · skill \`${lesson.skillId}\` · lesson version ${lesson.version} · status **${lesson.status}**`);
  lines.push("");
  lines.push("**Learning objectives**");
  lines.push("");
  lesson.objectives.forEach((objective) => lines.push(`- ${objective}`));
  lines.push("");
  (lesson.recall ?? []).forEach((check, n) => {
    const revised = REVISED_B6[check.id];
    lines.push(`### ${index + 1}.${n + 1} ${revised ? "↻ " : ""}\`${check.id}\``);
    lines.push("");
    if (revised) lines.push(`> ↻ **Revised in B6** (was flagged: ${revised.was}) **Change:** ${revised.change}`, "");
    lines.push(check.question + (check.illustration ? ` *(${check.illustration} scenario)*` : ""));
    lines.push("");
    check.options.forEach((option) => lines.push(option.id === check.answer ? `- **✓ ${option.id}) ${option.text}**` : `- ${option.id}) ${option.text}`));
    lines.push("");
    lines.push(`**Answer:** ${check.answer}. **Explanation:** ${check.explanation}`);
    lines.push("");
    lines.push("Review: ☐ approve ☐ change ☐ remove · Notes:");
    lines.push("");
  });
});
mkdirSync("docs/slavo-3.0/content-review", { recursive: true });
writeFileSync("docs/slavo-3.0/content-review/21a-recall-question-review.md", lines.join("\n"));
console.log(`questions ${all.length}, revised in B6 ${revisedFound}`);
