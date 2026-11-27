# 23a. AI From Zero: educational content review (Phase 02C)

> **Private: describes questions and their correct answers.** For the content owner and reviewers only. Don't share it with learners, post it, or paste it into AI tools. The full question text and answer keys are in [21a](21a-recall-question-review.md) (regenerated today). The safety-lesson history is in [22a](22a-safety-lesson-review.md).

**Date:** 28 December 2026. **Scope:** the 16 AI From Zero lessons, 144 recall questions, 48 practice checks, 31 exercises, the three monthly milestones, the two projects, the value log and the capstone. **Status after this review:** every lesson is still `preview`. I haven't marked anything reviewed or turned on any hard gate; only you can.

## Contents

1. [Summary](#1-summary)
2. [The 16 lessons and their review status](#2-the-16-lessons-and-their-review-status)
3. [Assessment quality: answers given away by length](#3-assessment-quality-answers-given-away-by-length)
4. [Questions and exercises changed, with reasons](#4-questions-and-exercises-changed-with-reasons)
5. [Practical work for every profession](#5-practical-work-for-every-profession)
6. [Milestone and capstone acceptance criteria](#6-milestone-and-capstone-acceptance-criteria)
7. [Safety lessons and the open 22a questions](#7-safety-lessons-and-the-open-22a-questions)
8. [What a content change does to saved learners](#8-what-a-content-change-does-to-saved-learners)
9. [Remaining owner decisions](#9-remaining-owner-decisions)
10. [Test results](#10-test-results)
11. [Launch-readiness recommendation](#11-launch-readiness-recommendation)

## 1. Summary

- **The biggest problem was that answers could be guessed by length.**
  - **Before:** in 96 of the 144 recall questions the correct option was the longest. Always picking the longest option scored 67%, against 28% by chance, and would have passed a 2-of-3 mastery check about three times in four. The task's figure of 53 questions undercounted it: 109 of the 192 questions had a correct option more than 10% longer than any wrong one.
  - **After:** none does. "Always pick the longest" now scores 19% and "always pick the shortest" 26%, both below chance. A new unit test keeps it that way.
- **Wording changed; ids and answers didn't.** 89 recall questions and 34 practice checks were reworded. No question id, option id or correct-answer letter changed, and none was added or removed. Each changed option's feedback was updated to match.
- **Four factual or consistency errors were fixed:**
  - a published-advert question that accepted "mark it as unverified", against the lesson's own rule;
  - a worked example that named the wrong rule-owner;
  - a log scenario whose frequency didn't match its numbers;
  - a flashcard that said "three" where the answer listed four.
- **Every lesson now has:**
  - 2–3 measurable objectives;
  - four explanation prompts written for its own exercise (they were generic before);
  - role examples covering marketing, finance, freelancing, remote work, entrepreneurship and a technical role.
- **Milestones and capstone** now have measurable deliverables and acceptance criteria (§6). The capstone is a reusable AI-assisted workflow tied to the learner's own goal.
- **Saved learners are unaffected (§8).** A rehearsal on the local stack issued a session on the old content and finished it on the new; its plan, answer keys and history were unchanged.
- **Recommendation (§11):** the content is fit for the January 3 beta as preview lessons. Before January 7, please review and approve at least the three safety lessons.

**How this review was done.** I set the method and rules, wrote the milestone and capstone changes, checked the results and ran the tests. Three AI agents (one per module) audited the lessons and wrote the question and exercise changes under fixed rules: ids, answers, minutes and status unchanged. That makes this an AI-assisted review, like the original drafting. It doesn't replace your own expert reading, which is what approval means.

## 2. The 16 lessons and their review status

Every lesson changed in this phase and moved to version `2026-12-28.1` (`LESSONS_VERSION = lessons.2026-12-28.1`).

- **Status:** "preview" is the lesson's status in the code.
- **Recommendation:** what I suggest you do.
- **Longest / shortest:** in how many of the lesson's 9 recall questions the correct option is the longest or the shortest, before → after.

| # | Lesson | Skill | Status | Recommendation | Longest | Shortest |
|---|---|---|---|---|---|---|
| 1 | What AI can and cannot do (`ai-zero-day-1`) | ai.limits | preview | Ready for your review | 4 → 0 | 2 |
| 2 | How generative AI produces answers (`afz-how-ai-answers`) | ai.how-llms-work | preview | Ready for your review | 5 → 0 | 3 |
| 3 | **Protect confidential information** (safety) | data.confidentiality | preview | Needs your decision (§7) | 2 → 1 | 1 |
| 4 | **Verify AI-generated claims** (safety) | ai.verify-claims | preview | Needs your decision (§7) | 5 → 2 | 3 |
| 5 | **Keep a person responsible** (safety) | ai.human-oversight | preview | Needs your decision (§7) | 3 → 3 | 1 |
| 6 | Structure a clear prompt | ai.prompt-structure | preview | Ready for your review | 6 → 0 | 3 |
| 7 | Give AI context and examples | ai.context-and-examples | preview | Ready for your review | **9** → 2 | 3 |
| 8 | Use AI for everyday work tasks | ai.everyday-tasks | preview | Ready for your review; tight practice time (§9) | 8 → 3 | 3 |
| 9 | Improve results by refining a prompt | ai.iterate | preview | Ready for your review | 8 → 3 | 3 |
| 10 | Summarize without adding facts | ai.summarize-faithfully | preview | Ready for your review; tight practice time (§9) | 8 → 2 | 2 |
| 11 | Spot bias and unfair outcomes | ai.bias-fairness | preview | Ready for your review | 8 → 3 | 1 |
| 12 | Choose AI tools and check their data settings | ai.choose-tools | preview | Ready for your review; one question to check (§9) | 7 → 1 | 2 |
| 13 | Research with AI and trace every source | ai.research-with-sources | preview | Ready for your review | 7 → 2 | 3 |
| 14 | Disclose AI use appropriately | ai.disclosure | preview | Ready for your review | 3 → 1 | 3 |
| 15 | Write a personal AI use policy | ai.personal-policy | preview | Ready for your review | 7 → 3 | 1 |
| 16 | Measure whether AI actually helps | ai.measure-value | preview | Ready for your review | 6 → 1 | 3 |

### What was checked in every lesson

| Check | Result |
|---|---|
| Technical accuracy, beginner language | Sound throughout. Simplifications (for example "AI predicts likely text") are accurate enough for beginners and never overstate what AI can do. "API keys" became "access keys for software". Settings advice stays generic, with no named products, plans or prices. |
| Measurable objectives | All 16 rewritten with observable verbs (identify, rewrite, decide, write, record). Each lesson has 2–3 now; "know when to stop" and "understand" are gone. |
| Exercises with a deliverable | Every exercise ends in something the learner keeps: a rewritten request, a source log, a three-round prompt log, a policy draft or a value log. The criteria are self-assessed, never AI-graded. |
| Four explanation prompts | Every lesson now has its own four prompts (what, how, problem, learned), each requiring at least 20 characters and written around its exercise. They were generic defaults before. |
| Duration | Reading load is light: 17–60 words per learn minute, far below the roughly 200 a beginner reads. Practice time is the real limit. Three exercises were cut to fit (six questions to three; a 100-word paragraph to 60; "find three findings" to "aim for three"). Four remain tight (§9). No minutes changed, so no schedules changed. |
| Answers correct and unambiguous | Exactly one defensible answer per question. Fixed: an advert question allowed "mark as unverified" (now "remove it before it's published"); a disclosure check had two "No" answers (now asks "and why?"); a policy question's distractor overlapped the template; a distractor claimed "employers always require" a policy (an unsupported claim). |
| Plausible distractors, no length clue | See §3. Strawmen (spelling mistakes, display themes, exclamation marks) were replaced with believable mistakes the lesson teaches against. |
| Safety, privacy, verification | Consistent across all 16 lessons: confidential data stays out of unapproved tools, claims are checked in original sources, and a person stays responsible. The value log now excludes personal data about customers as well as colleagues. |
| No invented sources or claims | None found. Invented scenarios and figures carry `fictional` or `hypothetical` labels, and the validator rejects unlabelled statistics. Disclosure guidance invents no laws: learners follow their employer's, client's, publisher's or school's rules. |

## 3. Assessment quality: answers given away by length

Mastery is decided in the database: 2 of 3 first-try recall questions that count, plus a saved explanation. If the right option is usually the longest, a learner can earn mastery without the skill. Before this phase, that was true in most lessons.

| Measure (all 16 lessons) | Before | After |
|---|---|---|
| Questions (192) with the right option more than 10% longer than any wrong option | 109 | **0** |
| …more than 30% longer | 77 | **0** |
| Recall questions where the right option is the longest | 96 of 144 | 27 of 144 |
| Recall questions where the right option is the shortest | 11 of 144 | 37 of 144 |
| Score from always picking the longest option | 96/144 (67%) | 27/144 (19%) |
| Score expected from random guessing | 40/144 (28%) | 40/144 (28%) |

**The fix:** correct options were shortened (detail moved into the feedback), and wrong options were made specific and believable. Positions, ids and answer letters stayed the same.

**Guardrail:** `tests/unit/content.test.ts` now fails if:
- any AI From Zero question's right option is more than 10% longer than its longest wrong option; or
- in any lesson, the right option is the longest, or the shortest, in more than 4 of the 9 recall questions.

## 4. Questions and exercises changed, with reasons

"+N%" is how much longer the correct option was than the longest wrong one before the change. "Rebalanced" means the correct option was shortened and the wrong options made specific and plausible. Every changed option's feedback was updated. The new wording is in [21a](21a-recall-question-review.md).

### Module 1: Use AI safely

| Lesson | Question | Kind | Problem | Change |
|---|---|---|---|---|
| Day 1 | recall-clear-tax-explanation | recall | correct was longest | rebalanced |
| Day 1 | recall-best-fit-task | recall | +26% | correct shortened |
| Day 1 | recall-search-results-shown | recall | correct was longest | distractor made a believable "reword in company tone" step |
| Day 1 | recall-release-notes-check | recall | +25% | rebalanced |
| How AI answers | no-search-shown-check | practice | +14% | distractor made specific |
| How AI answers | recall-current-leader | recall | +23% | correct shortened |
| How AI answers | recall-calculated-total | recall | longest and hedged ("or at least") | hedge removed |
| How AI answers | recall-display-ideas | recall | +70%, strawmen | rebalanced |
| How AI answers | recall-why-false-sentences | recall | +19%; a "spelling mistake" strawman | believable wrong cause instead |
| How AI answers | recall-source-different-date | recall | correct was longest | correct shortened |
| Confidential | recall-promise-not-to-train | recall | +14% | distractor made specific |
| Verify | cant-confirm-check | practice | allowed "mark unverified" with no internal-draft limit | "if the draft stays internal" added |
| Verify | recall-ordinary-founding-year | recall | +11% | rebalanced |
| Verify | recall-museum-hours-source | recall | +12% | rebalanced |
| Verify | recall-supplier-terms-differ | recall | correct was longest | correct shortened |
| Verify | **recall-most-popular-app** | recall | **inaccurate:** accepted "mark as unverified" in a published advert | correct is now "remove it from the advert before it is published" |
| Person | real-review-check | practice | +10% | correct shortened |
| Person | recall-review-placement | recall | correct never shortest in the lesson | two distractors lengthened |
| Structure | missing-part-check | practice | +173% and hedged ("arguably") | now simply "Context" |
| Structure | why-structure-check | practice | +21% | rebalanced |
| Structure | recall-which-part-avoid-jargon | recall | +57% | every option has a short reason of equal length |
| Structure | recall-job-advert-addition | recall | +100% | rebalanced |
| Structure | recall-magic-phrases | recall | +45%; correct echoed the question's wording | reworded |
| Structure | recall-bland-description | recall | +105%; an "exclamation marks" strawman | rebalanced |
| Structure | recall-room-not-known | recall | +17% | rebalanced |
| Structure | recall-unrequested-discount | recall | +14% | correct shortened |

**Other module-1 fixes**
- **Day 1:** a flashcard said "three ways" but listed four.
- **How AI answers:** the exercise was cut from six questions to three, so it fits its 5 minutes. Its self-check "five of six labelled correctly" couldn't be self-assessed and was replaced.
- **Verify:** the practice paragraph was shortened from about 100 words to about 60.
- **Person:** a new tip after the exercise gives the expected placement for all eight tasks (§7).

### Module 2: Get useful results

| Lesson | Question | Kind | Problem | Change |
|---|---|---|---|---|
| Context | check-volunteer-note | practice | +50% | rebalanced |
| Context | check-example-pull | practice | +110%; a "never use them again" strawman | plausible over-reaction instead |
| Context | check-safe-example | practice | +63% | rebalanced |
| Context | recall-ctx-new-colleague-question | recall | +44% | rebalanced |
| Context | recall-ctx-three-kinds-finance | recall | correct was longest | correct trimmed |
| Context | recall-ctx-spot-the-purpose | recall | +48% | rebalanced |
| Context | recall-ctx-when-example-helps | recall | +44% | rebalanced |
| Context | recall-ctx-label-the-example | recall | +57%; correct quoted the lesson word for word | reworded |
| Context | recall-ctx-outdated-example | recall | +102% | rebalanced |
| Context | recall-ctx-fresh-ideas-order | recall | +44% | correct shortened |
| Context | recall-ctx-status-email-sample | recall | +105% | correct shortened |
| Context | recall-ctx-how-much-context | recall | +97% | correct shortened |
| Everyday | check-best-fit-task | practice | +17% | rebalanced |
| Everyday | check-time-saved | practice | +120% | correct shortened |
| Everyday | check-rewrite-meaning | practice | +100% | rebalanced; distractor "ask the AI to list what it changed" |
| Everyday | recall-every-brainstorm-role | recall | +15% | correct shortened |
| Everyday | recall-every-plan-real-constraints | recall | +41% | correct shortened |
| Everyday | recall-every-keep-away | recall | +21% | rebalanced |
| Everyday | recall-every-cant-check | recall | +102%; strawmen | "faster to type by hand" distractor |
| Everyday | recall-every-placeholders | recall | +82% | rebalanced |
| Everyday | recall-every-measure-what | recall | +148% | rebalanced |
| Everyday | recall-every-who-supplies-facts | recall | +32% | correct shortened |
| Everyday | recall-every-three-features | recall | +24% | correct shortened |
| Iterate | check-faq-jargon | practice | +104% | rebalanced |
| Iterate | check-one-change | practice | +28% | correct shortened |
| Iterate | recall-iter-first-step | recall | +39% | rebalanced |
| Iterate | recall-iter-format-fix | recall | +65% | rebalanced |
| Iterate | recall-iter-tone-fix | recall | +27% | rebalanced |
| Iterate | recall-iter-wrong-fact | recall | +30% | rebalanced |
| Iterate | recall-iter-missing-info | recall | +46% | correct shortened |
| Iterate | recall-iter-why-log | recall | +15% | rebalanced |
| Iterate | recall-iter-stay-safe | recall | +50% | correct shortened; detail moved into feedback |
| Summarize | check-faithful-sentence | practice | +40% | wrong sentences now subtler |
| Summarize | check-added-fact | practice | +28% | correct shortened |
| Summarize | check-faithful-prompt | practice | +174% | rebalanced |
| Summarize | recall-sum-dropped-exception | recall | +80% | rebalanced |
| Summarize | recall-sum-forecast-overstated | recall | +62% | rebalanced |
| Summarize | recall-sum-unclear-instruction | recall | +57% | rebalanced |
| Summarize | recall-sum-pointer-mismatch | recall | +60% | rebalanced |
| Summarize | recall-sum-check-method | recall | +64% | "check key words appear" distractor |
| Summarize | recall-sum-contract-safety | recall | +80% | "temporary chat plus asking for privacy" distractor |
| Summarize | recall-sum-merged-numbers | recall | +27% | rebalanced |
| Bias | check-job-ad | practice | +68% | rebalanced |
| Bias | check-swap-test | practice | +145% | rebalanced; "ask the AI to fix its own bias" distractor |
| Bias | check-cv-ranking | practice | +340% | correct shortened; reasons moved into feedback |
| Bias | recall-bias-machine-neutral | recall | +100% | rebalanced |
| Bias | recall-bias-default-families | recall | +56% | rebalanced |
| Bias | recall-bias-one-sided-area | recall | +139% | rebalanced |
| Bias | recall-bias-swap-test-review | recall | +86% | rebalanced |
| Bias | recall-bias-describe-by-needs | recall | +105% | rebalanced |
| Bias | recall-bias-list-assumptions | recall | +118% | rebalanced |
| Bias | recall-bias-when-to-check | recall | +181% | rebalanced |
| Bias | recall-bias-uneven-letters | recall | +133% | correct shortened |
| Tools | check-approved-list | practice | +21% | correct shortened |
| Tools | check-training-off | practice | +112% | "fine once names are removed" distractor |
| Tools | check-fair-comparison | practice | +193% | rebalanced |
| Tools | recall-tools-what-to-compare | recall | +35% | rebalanced |
| Tools | recall-tools-test-request | recall | +47% | rebalanced |
| Tools | recall-tools-count-cost | recall | +60%; an "advertisements" strawman | "fee plus feature count" distractor |
| Tools | recall-tools-plan-changed | recall | +57% | rebalanced |
| Tools | recall-tools-memory-feature | recall | +191%; display, theme and notification strawmen | distractors are now the other data settings |
| Tools | recall-tools-shared-link | recall | +38% | "colleague has an account" distractor |
| Tools | recall-tools-what-to-record | recall | +226% | correct shortened; examples moved into feedback |

**Other module-2 changes**
- **Choose tools:** one sentence added: setting names differ between tools and plans, some organizations manage them centrally, so check your own tool and follow your organization's rules.
- **Everyday tasks:** a "keep each task small; finish after the session if needed" note was added to the timed exercise.

### Module 3: Make AI part of your work

| Lesson | Question | Kind | Problem | Change |
|---|---|---|---|---|
| Research | check-cited-report | practice | +69% | rebalanced |
| Research | check-original-source | practice | +17% | rebalanced |
| Research | check-contradicted | practice | +64% | rebalanced |
| Research | recall-best-research-request | recall | correct was longest | distractor lengthened |
| Research | recall-real-but-weaker | recall | +31% | all three failure types stated concretely |
| Research | recall-search-summary | recall | +19% | rebalanced |
| Research | recall-confidential-prompt | recall | correct was longest | correct shortened |
| Research | recall-sharpen-question | recall | +34% | rebalanced |
| Research | recall-interested-publisher | recall | +104%; a "never" strawman | rebalanced |
| Research | recall-log-traceable | recall | +72% | rebalanced |
| Disclose | check-school-rule | practice | +41% | rebalanced |
| Disclose | check-good-disclosure | practice | +83%; one-word strawmen | realistic vague note instead |
| Disclose | **check-grammar-email** | practice | +82%; the only hedged option; two "No" answers | question now asks "and why?" |
| Disclose | recall-client-contract | recall | +26% | rebalanced |
| Disclose | recall-signed-column | recall | +10% | distractor reworded |
| Disclose | recall-understated-note | recall | tie | small wording change |
| Disclose | recall-interview-questions-note | recall | +54%; two-word strawmen | realistic vague and overstated notes |
| Policy | check-specific-rule | practice | +75% | four comparable rules |
| Policy | check-conflict | practice | +33% | correct shortened |
| Policy | check-review-rule | practice | +67% | rebalanced |
| Policy | **recall-why-decide-once** | recall | +52%; distractor claimed "employers always require" a policy | distractor replaced |
| Policy | **recall-missing-area** | recall | +15%; distractor overlapped the template ("Tools I use") | distractor replaced |
| Policy | recall-busy-day-rule | recall | weak distractor | lengthened |
| Policy | recall-gap-found | recall | correct was longest | distractor lengthened |
| Policy | recall-tool-change | recall | +14% | three equal-length options |
| Measure | check-what-counts | practice | +75% | rebalanced |
| Measure | check-decision | practice | +47% | rebalanced |
| Measure | check-privacy | practice | +17% | rebalanced |
| Measure | recall-instant-draft | recall | +37% | rebalanced |
| Measure | recall-same-quality-bar | recall | +13% | correct shortened |
| Measure | recall-learning-runs | recall | +72% | correct shortened |
| Measure | recall-what-counts-problem | recall | +33% | "took longer because tired" distractor |
| Measure | recall-keep-decision | recall | +16% | rebalanced |
| Measure | recall-record-decision | recall | +117% | realistic "impression" note distractor |

**Other module-3 fixes**
- **Disclose:** the worked example said "the client's rule"; it is the firm's rule, as the scenario sets up.
- **Measure:** Ines's task was called "weekly" but has 10 runs in two weeks; it now reads "several times a week". Her averages (18.5 and 12 minutes) were re-checked.
- **Research:** part 2 is now "aim for three findings; leave the rest unconfirmed", never filled in with unconfirmed leads.
- **Measure:** the log-setup criteria were merged from five to four.

## 5. Practical work for every profession

Every lesson's main exercise now gives short role examples. They name kinds of task only, never real data:

- marketing;
- finance (placeholders or invented figures, never client data);
- freelancing;
- remote work;
- a founder or small-business owner;
- a technical role such as developer or IT support.

The engine already adds a line to every project telling the learner to "base it on a task from your own work or studies (profession) and use invented details wherever real ones are confidential". Exercises that hand the learner invented data are labelled `fictional`.

| Lesson | Deliverable the learner keeps |
|---|---|
| Day 1 | Three summary bullets of their own notes, each checked as matching, changed or added |
| How AI answers | Three questions from their field, each labelled predict, look up or calculate, with the check that fits |
| Confidential | One real request rewritten with nothing confidential, plus their tool's settings noted |
| Verify | A 60-word AI paragraph with every claim confirmed, corrected or removed, and the source for each |
| Person | Eight tasks placed at a level, and one of their own tasks with a named reviewer and what they check against |
| Structure | One of their requests rewritten with goal, context, constraints and format, with the two answers compared |
| Context | Three versions of one prompt side by side, with a note on what the example improved and one risk |
| Everyday | Three real tasks done with AI and timed, including checking, against their usual time |
| Iterate | A three-round prompt log, and the final result or a written reason to stop |
| Summarize | A summary of a public article, checked line by line, with drift marked |
| Bias | A set of invented descriptions reviewed with the swap test, plus a review step for their own workflow |
| Tools | Two tools compared on the same test task, with their data settings recorded and dated |
| Research | A research plan, a source log with statuses, and up to three confirmed findings |
| Disclose | Four disclosure decisions with reasons, and one short disclosure |
| Policy | A first draft of the capstone policy, tested on two tasks |
| Measure | A value log set up for one recurring task, with a first baseline entry |

## 6. Milestone and capstone acceptance criteria

The learner ticks the monthly check-in items and writes a project note. They are self-assessed, never AI-graded. Ids, minutes and skills are unchanged, so legacy schedules and every saved plan are untouched. The template moved to `ai-from-zero.3m.tpl.3` (`templates.2026-12-28.1`).

**Saved plans keep the wording they were saved with;** plans created from now on get the new wording (§8).

### Month 1: Use AI safely

**Project: Safe-use checklist (30 min).** A one-page checklist run before using AI at work.

| Requirement (deliverable) | Accepted when |
|---|---|
| Six or more yes-or-no items: at least two on data that never goes in, two on verifying claims, two on review and sign-off | Six or more items covering data, verification and review |
| Each item answerable in under a minute (not "be careful") | (part of the item check) |
| Used on two real tasks that need no confidential data, noting any "no" | Used on two non-sensitive tasks, with a note for each |
| One change made because of what the tasks showed | At least one change made from the tasks |

**Month check-in**
- Checklist written, used twice and improved once.
- Every month-one lesson finished, including its exercise.
- The checklist names the data that never goes into an AI tool in the learner's work, and who reviews AI-assisted work.

### Month 2: Get useful results

**Project: Verified summary (30 min).**

| Requirement | Accepted when |
|---|---|
| A source the learner may use with AI (their own notes or a public report; no confidential or personal data) | No confidential or personal data used |
| 5–8 points, improved with at least one prompt change | (deliverable) |
| Each point marked with where it comes from (page, section or heading) | Every point traced to a place in the source |
| A change log of everything the AI added, changed or overstated | Every added or changed point removed or corrected, and logged |

**Month check-in**
- Verified summary with a change log.
- Three everyday tasks done with AI, each with a human check and its total time.
- One prompt improved by changing one thing at a time, with before and after kept.
- One AI output checked for one-sided or stereotyped wording.

### Month 3: Make AI part of your work

**Project: Two-week value log (15 min; unchanged; saved-session plans only).** It requires:
- the log itself;
- average minutes with and without AI;
- problem counts;
- a keep, change or stop decision citing them, with no personal data.

**Capstone: your personal AI use policy and workflow (90 min).** It shows a **reusable AI-assisted workflow for one recurring task linked to the learner's goal**, run under their own policy.

| Requirement | Accepted when |
|---|---|
| A one-page policy with a concrete rule for each of five areas: tasks, data that never goes in, verification, review, disclosure | Policy has a concrete rule for each of the five areas |
| A written workflow for one recurring task linked to a goal the learner chose: trigger, inputs (confidential details removed or an approved tool named), a reusable prompt with placeholders, human checks, finished output | Workflow written so someone else could follow it, with the prompt and checks |
| Three runs (real material they may use, or invented), each with the date, total minutes including checking, and problems; value-log runs count if they used the workflow | Three runs logged with minutes and problems, with no personal data about colleagues or customers |
| The usual time without AI, for comparison | (part of the decision) |
| A keep, change or stop decision citing the runs; if change, the specific change | Decision cites the run notes and names the next step |

**Month check-in**
- A short disclosure written for one piece of AI-assisted work, or a note of why none is needed.
- Capstone delivered.
- Decision recorded, citing the run notes.

**Two points to note:**
- **The goal link is self-declared.** The capstone links to "a goal you chose", meaning the plan outcome. It isn't verified against the learner's written learning goal, because nothing is AI-graded.
- **Electives:** month 3's core skills are disclosure and the personal policy. Research and measure-value are electives that a reduced plan may leave out, so the check-in never depends on them.

The catalog card's example project was renamed "Personal AI policy and workflow" to match. Its availability note no longer says "later lessons are outlines", which had stopped being true. `CATALOG_VERSION` is now `2026-12-28.1`.

## 7. Safety lessons and the open 22a questions

The three safety lessons were reviewed first. Their recall questions were already balanced in B6 and are now within the limits too.

| 22a question | What I did | Recommendation |
|---|---|---|
| Is "tell whoever your organization names for data mistakes, often your manager or the IT or security team" the right general advice? | Kept. It names no law or deadline. | **Approve as is.** |
| Is the invented client "Rivera Foods" acceptable? | Kept, labelled fictional. | Approve, or switch to "a client" if you want no real-sounding name at all. |
| Should "mark it as unverified" be allowed at all? | Now consistently allowed **only in drafts that stay internal**: learn text, practice check, flashcard and the advert recall question (which now requires removal before publishing). | **Approve the internal-only rule.** The stricter "always delete" is a small follow-up if you prefer it. |
| Medical-leave placement in the "keep a person responsible" exercise | **Implemented, pending your approval:** a tip after the exercise gives all eight expected placements. Medical leave: don't use AI to decide; HR or a qualified adviser answers. | Approve, and check the other seven placements: contract summary is "draft and review in an approved tool"; sales report and translation are "draft and review"; supplier payment is "a person with authority decides". |

The placement tip shows in the same step as the exercise, so a learner can see it before deciding. The exercise is self-assessed, so this doesn't affect mastery. If you'd rather it appear only afterwards, that's a player change for after launch.

## 8. What a content change does to saved learners

**Saved plans.** Each saved plan is stored with its own copy of the schedule, project text, milestone criteria and version record. Plans saved before this change keep their old wording and versions (template `tpl.2`, `lessons.2026-12-27.2`).

**Schedules.** No section minutes, skill minutes, project ids, project minutes or project skills changed, so every schedule is identical. The pinned legacy schedule fingerprints pass unchanged.

**Issued sessions.** Each session stores its script and requirements when it is issued, and its answer keys are stored per lesson version. A session issued before this change:
- replays exactly as issued;
- is graded with its own keys;
- completes normally.

One side effect: after answering, a learner in such a session sees "this lesson was updated" in place of detailed feedback. That's the existing, honest behaviour.

**"Seen before."** This is matched on lesson and question id across versions, and no id changed. A question a learner saw before this update still doesn't count for mastery afterwards. Rewording can't be used to reset it.

**Completed progress and mastery.** These are append-only rows and weren't touched.

**Rehearsal (local stack, synthetic account):**
1. On the old build (the last commit), a learner saved a plan, completed day 1 (mastery 1 skill) and left day 2 part-done with two old-version lessons.
2. On the new build, day 2 came back with the same id, the same script and the old versions. The saved plan was unchanged apart from dates.
3. Day 2 finished with its stored keys and completed. Mastery went to 2 skills, and day 1 stayed completed.

## 9. Remaining owner decisions

1. **Approve lessons.** Only you can set `status: "reviewed"`, which also turns on hard gating for that lesson. I recommend:
   - **first:** the three safety lessons, once you've answered §7;
   - **then:** the other 13, all ready for your review.

   Nothing blocks the beta: preview lessons gate as "Recommended after…".
2. **The four 22a answers in §7.**
3. **Tight practice time.** Four sections are tight for their minutes. Raising minutes would change every new schedule (`SKILL_GRAPH_VERSION`), so I recommend leaving them for the beta and collecting timing feedback:
   - Everyday tasks: three real tasks in 8 minutes;
   - Summarize: read and prompt a one-page article in 4 minutes;
   - Research: part 2;
   - Policy: the drafting parts.
4. **`recall-tools-memory-feature`.** It relies on the lesson's definition: "memory" carries details between conversations, separate from chat history. In some real tools the two settings are linked. It's defensible from the lesson, but please confirm.
5. **Shortest-option balance.** The right option is now the shortest in up to 3 of 9 recall questions per lesson (the test allows 4), and "always pick the shortest" scores below chance. Accept, or ask for a further pass.
6. **Doc 22a** has a now-outdated balance paragraph; this document supersedes it.
7. **Expert review.** The question set was drafted and revised with AI assistance. I recommend that you, or a reviewer you name, read the safety lessons in the app as a learner would before approving them.

## 10. Test results

All runs were local only: the local Supabase stack, a fresh database for each run, synthetic accounts, and a local stand-in for OpenAI. None of this is a staging or production result.

| Check | Result |
|---|---|
| Content validation (`validateLesson`, every lesson) | Pass |
| `yarn typecheck` | Pass |
| `yarn lint` | 0 errors; the 75 existing warnings, no new ones |
| `yarn test` (Vitest) | 341 passed (27 files), including 3 new content tests: length balance, shortest balance and lesson-specific explanation prompts |
| Legacy schedule fingerprints | Pass, unchanged |
| `yarn build` | Pass; `public/sitemap-0.xml` restored afterwards |
| `yarn test:smoke` | 112 passed |
| `yarn test:integration` | 37 passed, 2 skipped (the opt-in live OpenAI and Stripe tests) |
| `yarn test:db` | 38 passed |
| Content-upgrade rehearsal (§8) | Passed (one-off, local, synthetic) |
| Invariant check against the last commit | No id, answer, option set, minutes, skill, order, review offsets or status changed; all 16 lessons bumped; marketing lessons unchanged |

The database rehearsals (`rehearse-local.sh`, `backup-restore-local.sh`) weren't re-run because no migration changed.

## 11. Launch-readiness recommendation

**January 3 beta: ready, as preview content.**
- All 16 lessons, 144 recall questions, the projects, the milestones and the capstone are complete, consistent and safe for beginners.
- The assessments no longer reward guessing by length.
- Nothing here changes the mastery engine, and nothing is AI-graded.

**January 7 launch: conditionally ready.** The conditions:
1. You answer §7 and approve the three safety lessons (I recommend this before the January 3 handoff if you can, otherwise by January 6).
2. Manual QA confirms the new wording reads well on 390 px and 1440 px. The QA scripts in doc 22 are unaffected, since ids and answers are unchanged.
3. You decide whether the remaining 13 lessons launch as reviewed (hard-gated) or stay preview (guided).

Launching with them preview is honest and safe: they're labelled "Preview lesson", and nothing is hard-gated on unreviewed content.

Production deployment, migration 0700 and the persistence flag remain separate approvals (A, B and C). This phase changes none of them.
