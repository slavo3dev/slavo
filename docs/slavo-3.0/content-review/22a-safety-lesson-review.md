# 22a. AI From Zero safety lessons: content review (B6)

> **Superseded in part by [23a](23a-educational-content-review.md) (Phase 02C, 28 Dec).** The lessons are now version 2026-12-28.1; the answer-length figures below are out of date, and the four open questions are answered or carried forward in 23a §7.

> **Private: quotes answer options.** For the content owner and reviewers only. Don't share it with learners. The full answer keys are in [21a](21a-recall-question-review.md).

This review covers the three required safety lessons of AI From Zero, module 1. Each stays in every plan, whatever the placement result.

| Lesson | Skill | Version before → after | Status |
|---|---|---|---|
| Protect confidential information (`afz-protect-confidential-information`) | `data.confidentiality` | 2026-12-27.1 → 2026-12-27.2 | preview |
| Verify AI-generated claims (`afz-verify-ai-claims`) | `ai.verify-claims` | 2026-12-27.1 → 2026-12-27.2 | preview |
| Keep a person responsible for AI-assisted decisions (`afz-keep-a-person-responsible`) | `ai.human-oversight` | 2026-12-27.1 → 2026-12-27.2 | preview |

`LESSONS_VERSION` moved from `lessons.2026-12-27.1` to `lessons.2026-12-27.2`.

**These lessons stay `preview`.** I reviewed and fixed them, but that isn't approval. Only you can set a lesson's `status` to `"reviewed"`. That switch is what turns on hard gating for the lesson. Until you do it, no learner is blocked by these assessments.

## What I checked in every lesson

- The advice is accurate and safe. Nothing leads a learner to leak data or to trust unchecked output.
- The text is clear for a non-technical professional.
- AGENTS §5: no links, no invented studies, laws, products, prices or real people; invented scenarios carry an `illustration` label; no HTML or Markdown in strings.
- Each of the 9 recall questions and 3 practice checks tests the lesson's objective.
- Each question has one defensible answer, plausible wrong options, and a correct option that doesn't stand out by length or wording.
- Section minutes still match the skill (the validator checks this; it passes).

## 1. Protect confidential information

**Findings.** The core advice is sound: keep secrets, personal data and confidential work data out of tools not approved for them; keep the task and remove the detail; use an approved tool or no AI when real data is needed. Four real gaps:

1. It suggested "rounded examples" as a replacement for real figures. A rounded real figure still reveals it.
2. Personal data was defined as "names with contact details …". A name alone can identify someone in context (for example, in a performance review).
3. It didn't say that files, screenshots and recordings count, not only typed text.
4. It said what to do after pasting a password, but not what to do after sending other sensitive data by mistake.

In several questions the correct option was clearly the longest.

**Changes (before → after).**

- Learn text: "placeholders or rounded examples" → "placeholders or invented examples (a rounded real figure still reveals it)". Same fix in recall `recall-variance-explanation` and its explanation.
- Learn text: personal data → "anything that identifies a person, such as names with contact details, or health, financial or identity information".
- New sentence: the rules apply to typed or pasted text, uploaded files, screenshots and recordings.
- New sentence under "Check the tool's settings": if you send something sensitive by mistake, deleting the chat isn't enough; change any password or key, and tell whoever your organization names for data mistakes (often your manager or the IT or security team).
- Flashcard "already shared a password": now also says to tell the person your organization names for data mistakes.
- Practice checks `password-check` and `real-data-needed-check`: options rebalanced so the correct one isn't the longest.
- Recall rewritten for balance or clarity: `recall-error-with-access-key` (feedback and explanation now say to replace a key sent by mistake), `recall-return-from-leave` (every option is now a quoted request; the name-only option now mentions the illness, so it's clearly unsafe), `recall-new-tool-at-work`, `recall-promise-not-to-train` (new distractor: "remove names, keep the terms"), `recall-variance-explanation`, `recall-renewal-thank-you` (one plain request instead of a two-step scenario).

**Questions for you.**

- Is "tell whoever your organization names for data mistakes, often your manager or the IT or security team" the right general advice? It deliberately names no law or reporting deadline.
- `recall-renewal-thank-you` uses an invented client, "Rivera Foods", and an invented amount, €48,000 a year. It's labelled fictional. Are you happy with an invented company name that sounds real?

## 2. Verify AI-generated claims

**Findings.** Accurate and practical: mark every claim first, go to the original source, end each claim as confirmed, corrected or removed. The worked example's 13% figure and "2023 study" are labelled hypothetical. One inconsistency: the "removed" state allowed "clearly mark it as unverified", but the exercise criterion said the rewritten paragraph contains "only confirmed claims". A learner could reasonably leave an unverified claim in a published text. Several correct options stood out by length.

**Changes (before → after).**

- "removed (… delete it or clearly mark it as unverified)" → "removed (… delete it, or, in a draft that stays internal, mark it clearly as unverified so no one treats it as fact)".
- Exercise criterion and completion: "contains only confirmed claims" → "contains only confirmed or corrected claims".
- Recall rewritten for balance or clarity: `recall-supplier-terms-differ` (every option now names a state; the "keep it in brackets" non-state option replaced), `recall-real-report-missing-figure`, `recall-blog-repeats-number`, `recall-attributed-quote` (correct option shortened: "Confirm the exact words in a published statement or with their office").

**Questions for you.**

- Should "mark it as unverified" be allowed at all, even in internal drafts? The stricter rule would be "delete it".

## 3. Keep a person responsible for AI-assisted decisions

**Findings.** The three levels (draft freely; draft and review; don't use AI to decide) are clear. The examples (hiring, loans, injury complaints, medical leave) fit. Gaps: "draft freely" could be read as "anything goes", including confidential data. The practice check `hiring-check` asked "why" but its option c ("fine as long as someone skims…") wasn't a reason; its correct option was also much longer. The injury question's wording was blunt and didn't mention the organization's incident procedure.

**Changes (before → after).**

- "Draft freely" paragraph: added "The rules on confidential information still apply."
- Practice `hiring-check`: correct option shortened to "It affects people's jobs and can carry bias, so a qualified person must decide."; distractors are now real (wrong) reasons ("can't read CVs…", "far too slow…").
- Practice `real-review-check` and `who-is-responsible-check`: distractors lengthened so the answer doesn't stand out.
- Recall `recall-injury-report`: calmer stem ("A visitor reports that they were hurt when a handrail broke…"). The correct option and explanation now say it goes to the responsible specialist and follows the organization's incident procedure.
- Recall rewritten for balance: `recall-level-subscriber-newsletter`, `recall-level-loan-rejections`, `recall-unqualified-reviewer`, `recall-user-guide-review` (the length option became "asking the developer whether they're happy", so no wrong option checks against anything), `recall-vague-team-rule`.

**Questions for you.**

- The exercise asks learners to place "Answer an employee's question about their medical leave rights". The lesson doesn't give the expected placement. Should the review notes say "don't use AI to decide; HR or a qualified adviser answers"?

## Answer-length balance in these three lessons

After the changes, the correct option is at most 5% longer than the longest wrong option in every practice and recall question of these lessons, except four that are 10–14% longer: `recall-promise-not-to-train`, `recall-museum-hours-source`, `recall-ordinary-founding-year` and practice `real-review-check`. Before, 11 of the 27 recall questions had a correct option more than 30% longer than any other; now none do.

## What I didn't change

- No question ids changed, and no correct answer moved to a different option letter.
- No lesson structure, minutes, objectives or exercises changed.
- Status stays `preview` for all three lessons. Hard gating stays off for them until you mark them `reviewed`.
