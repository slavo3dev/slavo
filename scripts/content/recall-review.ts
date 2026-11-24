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

const FLAGGED: Record<string, string> = {
  "recall-reading-list-title": "Wording: check the scenario is unambiguous.",
  "recall-staff-spreadsheet": "Wording: check the scenario is unambiguous.",
  "recall-explain-to-colleague": "Check the distractors aren't also defensible.",
  "recall-return-from-leave": "Check the distractors aren't also defensible.",
  "recall-renewal-thank-you": "Check the scenario is realistic for a beginner.",
  "recall-supplier-terms-differ": "Check the correct option is clearly the best one.",
  "recall-injury-report": "Sensitive topic: check tone and the escalation advice.",
  "recall-all-four-parts": "Check it tests understanding, not memorising a list.",
  "recall-sum-wrong-person": "Check the scenario is unambiguous.",
  "recall-every-closure-to-customers": "Check the correct option is clearly the best one.",
  "recall-iter-no-progress": "Check the distractors aren't also defensible.",
  "recall-ctx-three-kinds-finance": "Long correct option: length may give the answer away.",
  "recall-bias-discount-decision": "Long correct option: length may give the answer away.",
  "recall-tools-temporary-chat": "Long correct option; also check the claim about tool settings stays generic.",
  "recall-stop-decision": "Check the correct option is clearly the best one.",
  "recall-gap-found": "Check the scenario is unambiguous.",
  "recall-unknown-rules": "Check the advice stays general (no invented rules or laws).",
  "recall-board-analysis": "Check the scenario is realistic and the answer clearly best.",
};

const afz = lessonLibrary.filter((lesson) => lesson.module.trackIds.includes("ai-from-zero"));
const all = afz.flatMap((lesson) => lesson.recall ?? []);
const flaggedFound = all.filter((check) => FLAGGED[check.id]).length;
const lines: string[] = [];
lines.push("# 21a. AI From Zero recall questions: content review");
lines.push("");
lines.push("> **Private: contains answer keys.** For the content owner and reviewers only. Don't share it with learners, post it, or paste it into AI tools. The app never serves this file; learners only ever see a question and its options, and get the answer after their single attempt.");
lines.push("");
lines.push(`Generated from the lesson library (\`scripts/content/recall-review.ts\`). ${afz.length} lessons, ${all.length} questions, ${flaggedFound} of ${Object.keys(FLAGGED).length} flagged questions found. Every question is **preview** until you approve its lesson.`);
lines.push("");
lines.push("**How to review.** For each question check: one option is clearly best; the others are plausible but wrong; the scenario is realistic and invented (no real people, companies, studies, laws or prices); it tests the lesson's objectives, not trivia; and the explanation teaches. Mark a lesson reviewed by setting its `status` to `\"reviewed\"` (which also turns on hard gating for it) once all nine of its questions pass.");
lines.push("");
lines.push("**⚑ = flagged** during drafting for a closer look (18 questions). Under each one is a suggested review focus; the questions themselves were drafted by AI-assisted authoring and none is approved yet.");
lines.push("");
lines.push("## Contents");
lines.push("");
afz.forEach((lesson, index) => lines.push(`${index + 1}. [${lesson.title}](#${index + 1}-${lesson.id}) (${lesson.module.title}, ${(lesson.recall ?? []).length} questions${(lesson.recall ?? []).some((check) => FLAGGED[check.id]) ? ", ⚑" : ""})`));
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
    const flag = FLAGGED[check.id];
    lines.push(`### ${index + 1}.${n + 1} ${flag ? "⚑ " : ""}\`${check.id}\``);
    lines.push("");
    if (flag) lines.push(`> ⚑ **Flagged. Suggested focus:** ${flag}`, "");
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
console.log(`questions ${all.length}, flagged ${flaggedFound}`);
