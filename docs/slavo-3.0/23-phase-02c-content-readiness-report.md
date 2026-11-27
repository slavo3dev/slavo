# 23. Phase 02C: educational content and launch readiness

**Date:** 28 December 2026. **Status:** built and tested on the local stack. Stopped for owner review. Nothing is deployed, migrated or enabled, and every lesson is still `preview`.

This report doesn't quote answers. The question-by-question review, with correct answers, is the private [23a](content-review/23a-educational-content-review.md).

## What was built

- **A content audit of AI From Zero:** 16 lessons, 144 recall questions, 48 practice checks, 31 exercises, three milestones, two projects, the value log and the capstone. It covered accuracy, beginner language, objectives, deliverables, explanation prompts, duration, answer correctness, distractors, safety guidance and unsupported claims.
- **Fair assessments.** In 96 of the 144 recall questions the correct option was the longest, so "always pick the longest" scored 67%, against 28% by chance. 89 recall questions and 34 practice checks were reworded. No question now has a correct option more than 10% longer than any wrong one, and both "pick the longest" (19%) and "pick the shortest" (26%) now score below chance.
- **Four errors fixed:**
  - an advert question that accepted "mark it as unverified" for published text;
  - a disclosure check with two defensible answers;
  - a worked example that named the wrong rule-owner;
  - a log scenario whose frequency didn't match its numbers.
- **Every lesson now has:**
  - 2–3 measurable objectives;
  - its own four explanation prompts (what, how, problem, learned);
  - role examples for marketing, finance, freelancing, remote work, entrepreneurship and technical roles.
- **Exercises sized to their time.** Three exercises were reduced to fit their minutes; no minutes changed.
- **Measurable milestones and capstone.** Monthly check-ins, both projects and the capstone now have measurable deliverables and acceptance criteria. The capstone is a reusable AI-assisted workflow for a recurring task linked to the learner's goal, run three times under their own one-page policy.
- **Safety lessons:**
  - the "mark as unverified" rule is applied consistently, for internal drafts only;
  - the "keep a person responsible" exercise now gives its expected placements, including medical leave: HR or a qualified adviser answers. This is pending owner approval.

## Decisions applied

- **No change to the mastery engine, and no AI grading.** Project and check-in criteria stay self-assessed.
- **No id, answer letter, option set, minutes, skill or status changed.** Saved plans, issued sessions, completed progress and legacy schedules are unaffected; §Test results shows the rehearsal.
- **Unreviewed lessons stay `preview`.** Approval and hard gating are the owner's.

## Versions

| What | Before → after |
|---|---|
| All 16 AI From Zero lessons | `2026-12-27.x` → `2026-12-28.1` |
| `LESSONS_VERSION` | `lessons.2026-12-27.2` → `lessons.2026-12-28.1` |
| AI From Zero template | `ai-from-zero.3m.tpl.2` → `tpl.3`; `TEMPLATES_VERSION` `templates.2026-12-28.1` |
| `CATALOG_VERSION` | `2026-12-19.1` → `2026-12-28.1` (AI From Zero example project and availability note) |
| Engine, skill graph, assembly, progression, roadmap, content model | unchanged |

The marketing lessons are unchanged. Module 1 and 2 lessons are shared with AI for Marketing, so its plans get the improved versions too.

## Files

**Changed**
- `lib/learning/content/library/afz-module-{1,2,3}.ts`
- `lib/learning/content/recall/afz-module-{1,2,3}.ts`
- `lib/learning/content/lessons.ts`
- `lib/learning/curriculum/templates.ts`
- `lib/learning/catalog/tracks.ts`
- `lib/learning/catalog/reference.ts`
- `tests/unit/content.test.ts` (3 new tests: length balance, shortest balance, lesson-specific explanation prompts)
- `scripts/content/recall-review.ts` (header note)

**Docs**
- New: `docs/slavo-3.0/23-…` and `content-review/23a-…`.
- Regenerated: `content-review/21a-…`.
- Updated: 22, 22a (pointer), 04, 08, 09, the README index, AGENTS.md and FEATURES.md.

## Screenshots

No new screens or layout changes, so no new screenshots. Manual QA should look at the reworded lessons at 390 px and 1440 px (see [22](22-qa-beta-handoff.md)).

## Test results

All runs were local only: the local Supabase stack, a fresh database for each run, synthetic accounts, and a local stand-in for OpenAI.

| Check | Result |
|---|---|
| `yarn typecheck` | Pass |
| `yarn lint` | 0 errors; the 75 existing warnings, no new ones |
| `yarn test` | 341 passed (27 files) |
| Legacy schedule fingerprints | Pass, unchanged |
| `yarn build` | Pass |
| `yarn test:smoke` | 112 passed |
| `yarn test:integration` | 37 passed, 2 skipped (opt-in live OpenAI and Stripe) |
| `yarn test:db` | 38 passed |
| Content-upgrade rehearsal | Passed: a session issued on the last commit's content, with one day already completed, was replayed, graded with its stored keys and completed on the new build. The saved plan, its versions and day 1's history were unchanged. |
| Invariant check against the last commit | No id, answer, option set, minutes, skill, order, review offsets or status changed. Exercise criteria changed in one exercise (measure-value set-up: 5 → 4), which applies to newly issued sessions only. |

The database rehearsal scripts weren't re-run because no migration changed.

## Content readiness

| Lessons | Recommendation |
|---|---|
| The three safety lessons | Ready for review once the owner answers four questions (23a §7) |
| The other 13 | Ready for owner review |
| All 16 | Still `preview` |

## Limitations

- **AI-assisted review.** The review and rewrites were done with AI assistance and don't replace the owner's expert approval.
- **Tight practice time.** Four practice sections are tight for their minutes: everyday tasks, summarize, research part 2 and policy drafting. Raising minutes would change new schedules, so it's left for beta feedback.
- **Wording updates only reach new plans.** Plans saved before today keep their old milestone and project wording; they are snapshots.
- **Old sessions lose detailed feedback.** A session issued before today shows "this lesson was updated" in place of detailed feedback after an answer; grading is unaffected.
- **Self-declared goal link.** The capstone's link to the learner's goal isn't checked, because nothing is AI-graded.

## Security status

- **Answer keys** stay server-only: the library and recall bank are still imported only by server code, and the unit test that enforces this passes.
- **Data:** no new routes and no database changes.
- **Production:** no production access, deploy, migration or flag change.

## Owner actions

1. Answer the four safety questions in 23a §7.
2. Approve the three safety lessons. Then decide whether the other 13 launch as reviewed (hard-gated) or as preview (guided).
3. Confirm `recall-tools-memory-feature` (23a §9).
4. Decide whether tight practice minutes wait for beta feedback (recommended).
5. Manual QA: read the reworded lessons in the app.

## Next phase

**January 3 QA beta handoff and feature freeze,** using doc 22 with these content versions. After the owner's approvals, mark the approved lessons `reviewed`. That is a status change only, plus a version bump if anything else changes. Then proceed to the separate release approvals A, B and C for the January 7 conditional launch.
