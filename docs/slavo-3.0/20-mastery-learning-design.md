# 20. Mastery-based learning: design, implementation and testing plan

26 Dec 2026 · for the owner · **Approved 26 Dec as the scope of Phase 02B.2 Part B and Phase 02B.3, with the decisions in §0, which override anything below that differs.** B1–B5 are built on the local stack ([21](./21-phase-02b2-part-b-implementation-report.md)); differences are in §18a. Migration 0700 and production persistence each need a separate explicit approval.

## Summary

- **The cycle:** Recall → Learn → Practice → Explain → Reflect → Review → Progress.
  - Every session opens with retrieval practice on the last completed lesson and on any reviews due.
  - Every lesson ends with a practical activity and a written explanation.
  - The server decides what unlocks next, from verified records only.
- **Most of the foundation exists already** (§2). Migration 0300, which is on production, holds:
  - server-graded knowledge checks;
  - verified session completion;
  - exercise evidence and reflections;
  - review schedules;
  - an idempotent sync log for mobile.

  No route writes to these tables yet: Part B is where they get wired up.
- **The main new piece is a small, pure progression layer** (`lib/learning/progression/`, §4). The curriculum engine keeps producing the roadmap. The progression layer turns *roadmap + verified learner record + date* into today's session. The same inputs always give the same session, and the server stores each issued session, so the result is auditable and the same on web and mobile.
- **Four signals stay separate:** lesson completion, recall performance, practical evidence and demonstrated mastery (§5). Earned completion and mastery are never taken away. Forgetting changes a skill's *review* status only.
- **Spaced repetition: switch new plans to 1, 3, 7, 14 and 30 days** (§7).
  - The 1-day step is the session-opening recall, so it costs nothing extra.
  - Simulated on real AI From Zero plans, it puts about 45% more reviews inside the 3-month track (76 against 52–54).
  - It peaks above the recall budget on 3 of about 40–50 study days with 24-minute sessions, and never with 45-minute ones. Those overflow reviews move to the next session; none is dropped.
  - Legacy plans keep 2, 7, 21 and 60 (their schedules are pinned).
- **No AI scoring.** Mastery rests on server-graded checks plus the learner's practical evidence, checked against the lesson's written criteria. Human feedback is optional and comes later (Phase 02B.3).
- **Proposed split:**
  - Part B, for 9 January: persistence, recall-first sessions, mastery gating, the 1/3/7/14/30 ladder, and the text, code and link journal. AI From Zero only.
  - Phase 02B.3: attachments, human feedback, test-out, catch-up sessions, profession-specific variants and the XP-ready event view.
- **The 9 January risk is real** (§18). Part A isn't accepted yet. Part B is the largest change since 01D, and AI From Zero needs about 64 new recall questions. If any of these slips, ship persistence with recall-first sessions and soft gating (a "recommended next" instead of a lock) on 9 January, and switch on hard gating a week later. §19 asks you to choose.

## 0. Owner decisions (26 Dec)

| # | Decision | What it changes in this design |
|---|---|---|
| 1 | Adaptive 1, 3, 7, 14, 30-day reviews for new plans; legacy plans unchanged | As §7 |
| 2 | **Hard gating for reviewed and validated lessons; guided progression for unreviewed ones, clearly labelled** | The gate depends on the lesson's `status`. A `preview` lesson shows "Guided: this lesson isn't reviewed yet, so it doesn't lock what comes next", and its dependants open anyway. Its mastery is still recorded, so hard gating applies automatically once the lesson is reviewed. **Every AI From Zero lesson is `preview` today, so at launch all of them are guided until you review them.** |
| 3 | 2 of 3 first-try recall questions plus submitted practical evidence | As §6. The UI and API label recall "Checked by Slavo.io" and practical work "Self-assessed" everywhere, never as one score. |
| 4 | Pools toward **at least 9 distinct recall questions per lesson**; the first month of AI From Zero first | Replaces "at least 4" (§10, §17). 16 lessons × 9 = 144 new questions, separate from the 46 existing practice checks, whose answers learners may already have seen. Month 1 first: about 6 lessons, 54 questions. The validator requires 9 for a lesson to be `reviewed`, and 3 for it to be playable at all. |
| 5 | A revealed answer never counts as independent evidence; alternatives or human review when the pool runs out | Replaces the "pool repeats" fallback in §6. A question whose answer was shown to this learner is never used for their mastery again. When no unseen question is left, the skill shows "Ask for a review" (human review, 02B.3); until then it stays *not yet demonstrated*. It is never downgraded, and never passed on reused questions. |
| 6 | Successful checks required for critical safety and privacy concepts | Safety skills (`UNIVERSAL_ESSENTIALS` and every skill marked `safety`) are hard-gated **even when the lesson is still `preview`**: completing them needs a passed mastery check, not just a completed session. **Changed in B6 (owner brief, 26 Dec: "never enable hard gating using unvalidated safety assessments"):** a lesson hard-gates only when it is `reviewed`; safety lessons hard-gate once you mark them reviewed. |
| 7 | Every instructional lesson has practical work, an explanation and a reflection | Validator rule: an exercise, the four explanation prompts (defaults allowed) and a reflection in every lesson. |
| 8 | Each new session starts with retrieval on the previous completed lesson and relevant due reviews | As §3 and §8; the first session is exempt. |
| 9 | Completion history is permanent; failed recall creates a refresh requirement | As §5 and §9 |
| 10 | A 6-month AI From Zero option for 12-minute sessions, if feasibility tests pass; recommend 24 minutes and 3 months | A new template version for AI From Zero with `durationsMonths: [3, 6]`, shown only if engine tests give a fitting plan at 12 minutes for 3, 4 and 5 study days. Onboarding marks "24 minutes, 3 months" as recommended. |
| 11 | A lightweight personal learning goal in the profile, aligned with practical work | New optional `learner_profiles.learning_goal` (up to 200 characters, plain text). Exercises show it next to the profession hint ("Your goal: …"). It's a display string only: never used to choose content, never sent to AI, analytics or logs. Added by migration 0700. |
| 12 | Out of launch scope: advanced XP, badges, leaderboards, attachments, automated AI grading | As §12 and §18 |
| 13 | Use the existing progression, curriculum and review foundations; no duplicate engines | As §4. `composeDay` extends assembly's input; it isn't a second engine. |

## 1. Scope and constraints

- AI From Zero only for the launch; other tracks keep the current preview behaviour.
- No new infrastructure: the same Next.js app, Supabase project, issuer and `/api/v1/me/*` pattern ([02](./02-system-architecture.md), [15 §4.2](./15-mobile-and-microlearning-architecture.md#42-version-1-for-saved-progress-contract-02a-built-in-02b2-part-b-local-stack-only)).
- No AI-generated curriculum, no AI grading, no paid AI in planning or progression.
- The database readiness gate holds. Persistent progress is switched on only by a server flag, `LEARNING_PERSISTENCE_ENABLED`, which defaults to off and needs your approval.
- Advanced gamification is deferred. This design only makes XP and milestones possible later (§12).

## 2. What exists today, and the gap for each requirement

| # | Requirement | Exists | Gap |
|---|---|---|---|
| 1 | Session opens with recall of the last lesson and due reviews | Recall is a stage, but **last** in the session; spaced reviews are placed in the plan when it's generated (`SPACED_REVIEW_OFFSETS = [2, 7, 21, 60]`) | Recall first; content picked from the learner's record at issue time |
| 2 | Prerequisite-dependent content only after demonstrated understanding | The engine orders by hard prerequisites (calendar order only) | A server-side unlock decision |
| 3 | First lesson exempt from recall | — | A rule in the progression layer |
| 4 | Corrective explanations, focused practice, retries | Per-option feedback; explanation after 2 wrong tries; `review_lesson` and `refresher` task kinds | A remediation step; unseen questions for each retry (the answer is shown after 2 tries, so asking the same question again proves nothing) |
| 5 | A practical activity in every lesson | The validator requires at least one exercise per lesson | A link to the learner's goal: a profession hint in the exercise |
| 6 | Explain what you did, how it works, what problem it solves, what you learned | One reflection prompt per session | An Explain block with four prompts |
| 7 | Code, text, links, optional attachments | `exercise_evidence.note` (4,000 characters, plain text) | A structured journal entry; attachments in 02B.3 |
| 8 | Private learning journal | `exercise_evidence`, `reflections` (owner-only RLS) | A journal view and route |
| 9 | Extend the existing spaced repetition | `review_schedules`, created by `complete_session` from the session's `reviews.offsets` | Adaptive next step after each review; the new ladder |
| 10 | Recall and reviews inside 12/24/45 | Stage allocations per format (`SESSION_FORMATS`) | Recall cap, overflow rollover, moving new work later |
| 11 | Four separate signals | Completion verified (`completion_events`); checks verified | Recall outcomes, mastery records |
| 12 | Server-verified progression | `complete_session` takes no done flag; `submit_knowledge_check` grades against private keys | Mastery and unlock decisions in the database |
| 13 | Not only AI scores | No AI scoring exists | Keep it that way; rubric and human feedback |
| 14 | Missed days, catch-up, prior knowledge | Placement marks skills `skip` / `review` / `learn` | Sessions built from the record, not the calendar; credit from placement |
| 15 | Never remove earned progress | Append-only completions and check results | Same for mastery; forgetting affects review status only |
| 16 | Ready for goal-based XP and milestones | Month milestones in the plan | A verified event view (§12) |
| 17 | React Native compatibility | One content model, `PlayerScript`, v1 contracts, `sync_events` | New blocks and routes in the same shared shapes |

## 3. The learning cycle in a session

| Step | Timed? | What happens | Where it comes from |
|---|---|---|---|
| **Recall** | Yes | 2–3 server-graded questions on the last completed lesson, then due reviews, most overdue first and safety topics first. Skipped when there's no completed lesson yet (requirement 3). | Progression layer (§4) |
| **Learn** | Yes | Lesson sections tagged `learn`, as now; or a corrective explanation when mastery wasn't shown | Lesson library |
| **Practice** | Yes | The lesson's exercise and knowledge checks, with a goal-related hint | Lesson library |
| **Explain** | Yes | Four short prompts: what you did, how it works, what problem it solves, what you learned. Saved to the journal with the evidence. | New `explanation` block |
| **Reflect** | Yes | The existing reflection prompt | Unchanged |
| **Review** | No | Results screen: which checks were right first time, the explanations, the criteria the learner ticked | Player summary |
| **Progress** | No | The server's decision: *mastered, next lesson unlocked*, or *practise this again next session* | Mastery evaluation (§6) |

**Proposed stage minutes** (they replace `SESSION_FORMATS.allocation`; a new `ENGINE_VERSION`):

| Format | Recall | Learn | Practice | Explain | Reflect |
|---|---|---|---|---|---|
| 12 Daily Focus | 3 | 4 | 3 | 1 | 1 |
| 24 Skill Builder | 5 | 8 | 7 | 2 | 2 |
| 45 Deep Learning | 8 | 14 | 17 | 3 | 3 |

These are defaults, not quotas, as today. Lessons keep their learn and practice minutes (the validator still checks them against the skill graph); a smaller learn/practice share only means a lesson spreads across more parts.

## 4. Architecture: roadmap and progression

```text
                      ┌──────────────────────────┐
 placement, profile ─▶│ curriculum engine        │─▶ plan revision (roadmap)
                      │ (unchanged API; reserves │    order, parts, months,
                      │  a recall slot per day)  │    milestones, projects
                      └──────────────────────────┘
                                   │
 verified learner record ─────────▶│
 (completions, check results,      ▼
  reviews, mastery, evidence)  ┌──────────────────────────┐
                               │ progression (NEW, pure)  │─▶ day composition
 date, time zone ─────────────▶│ lib/learning/progression │    recall items, remediation,
                               └──────────────────────────┘    new work, budgets
                                           │
                                           ▼
                               assembly (buildSessionScript, existing)
                                           │
                                           ▼
                               issuer → issue_session (stored, immutable for the date)
```

- **The engine** keeps generating the roadmap deterministically: order, prerequisites, safety topics, months, milestones, projects and the PDF. For new microlearning plans it stops placing specific spaced reviews and **reserves the recall slot** instead. Legacy minutes-per-day plans are untouched, and their fingerprints stay pinned.
- **The progression layer** is new, pure and client-free. Signature, in outline:

  ```ts
  composeDay(plan: Plan, record: LearnerRecord, date: string, lessons: LessonSource): DayComposition
  ```

  `LearnerRecord` is a snapshot of *verified* rows only:
  - completed sessions;
  - check results;
  - recall outcomes;
  - review steps;
  - mastery records.

  The output names the recall items, any remediation, the new tasks taken from the roadmap in order (only those whose prerequisites are mastered or credited), and the minutes for each stage.
- **Determinism:** the same plan revision, record snapshot, date and versions give the same composition. The issued session stores its composition and requirements, so later records never change a session that was already issued.
- **Trust comes from the write path.** Verified tables can be written only by `SECURITY DEFINER` functions or the issuer. The server can therefore read the record as the learner (RLS) and still trust it.
- **Assembly** keeps turning tasks into a `PlayerScript`. It gains three block types: `recall_check`, `explanation` and `evidence`. Its principle changes from "never reschedules" to "**never decides**": the progression layer decides.
- **Roadmap honesty:** when a learner is behind the roadmap, Today and the PDF say so ("about 4 study days behind"). Re-planning stays a suggestion, never automatic ([04 §9](./04-curriculum-engine.md#9-regeneration-and-adaptation)).

## 5. Four signals, kept separate

| Signal | Means | Decided by | Can it go away? |
|---|---|---|---|
| **Lesson completion** | Every required activity of the session was done | `complete_session` (exists) | Never |
| **Recall performance** | How the learner did on retrieval questions on a given day | `submit_recall` (new), graded against private keys | It's a history of attempts; each attempt is kept |
| **Practical evidence** | The learner submitted work and an explanation that meets the lesson's minimums | `submit_evidence` (new): presence and length checks; criteria self-ticked | Never; the learner may add newer versions |
| **Demonstrated mastery** | Checks passed without the answer shown, and practical evidence submitted | `evaluate_mastery` (new), in the database | **Never.** A failed review sets *needs refresh*, not *not mastered* |

**Shown to the learner as:**

| Label | Meaning |
|---|---|
| Completed | The session or lesson was done |
| Demonstrated | Checks passed, plus the learner's own evidence |
| Reviewed by a mentor | Phase 02B.3: a person looked at the evidence |
| Refresh due | A review is due, or the last review missed |

Completion never says "mastered", and time spent never counts.

## 6. Mastery gate

**What counts as demonstrated** (for each skill, for the launch):

1. **Checks:** at least 2 of 3 mastery questions right **on the first try**, in one session. The questions come from the lesson's recall pool (§10), so they aren't the practice checks whose answers the learner may already have seen. A question becomes ineligible once its answer has been shown to this learner.
2. **Evidence:** the lesson's exercise submitted, with every criterion ticked and the four explanation prompts answered (minimum lengths). This is self-assessed, and labelled as such.
3. Both are recorded in the database by `evaluate_mastery(session_id, skill_id)`, called from `complete_session`. The result is an append-only `skill_mastery` row with `source = 'demonstrated'`.

**When understanding isn't shown yet** (requirement 4):

- The session still completes. Completion and mastery are separate.
- The next session puts remediation first, after Recall:
  - the explanations of the questions missed;
  - the lesson summary and one worked example (the existing `review_lesson` content);
  - one focused practice activity;
  - a new attempt with **questions not used before**.
- Retries are unlimited, with one attempt per session; spacing them helps memory. Once the unseen questions run out, the pool repeats, starting with the questions seen longest ago, with options in a new order. The learner is told, and the questions still count only when answered right first time in that session.
- After 3 attempts without success, the screen suggests asking the AI Mentor or rereading the lesson. That's advice only; nothing is graded by AI.

**What waits and what doesn't:**

- Only skills whose **hard prerequisites** aren't mastered or credited wait.
- The AI From Zero graph branches early. `ai.limits` alone unlocks five skills. A learner still working on `ai.prompt-structure` can go on with `data.confidentiality`, `ai.verify-claims` and others, so a gate rarely stops the day.
- If nothing new is unlocked, the session holds Recall, remediation and an optional extension. It's never padded with locked content.

**Rules:**

- **First lesson:** no previous-lesson recall (requirement 3). It still has its own mastery check.
- **Prior knowledge** (requirement 14): a skill placed `skip` is **credited**, with `source = 'placement'`. That unlocks its dependants, but isn't shown as demonstrated.
- **Safety topics:** never credited from placement alone, as today (they're reviewed, never skipped). Their review lesson ends with a mastery check.
- **Test-out** (02B.3): take the mastery check for a skill without its lesson; passing gives `source = 'test_out'`.

## 7. Spaced repetition: the evaluation

**Method.** I generated real AI From Zero plans with the current engine: the track's only duration (3 months), 24- and 45-minute sessions, and 3 or 5 study days a week. I took each skill's finishing date. Then I placed reviews with each ladder on the first study day on or after the due date, at 1.5 minutes a skill (two questions).

| Session | Days/week | Ladder | Reviews inside the plan | Peak review minutes | Days over the recall budget |
|---|---|---|---|---|---|
| 24 | 3 | 2, 7, 21, 60 | 52 of 64 | 4.5 | 0 of 39 |
| 24 | 3 | 1, 3, 7, 14, 30 | 76 of 80 | 7.5 | 3 of 39 |
| 24 | 5 | 2, 7, 21, 60 | 53 of 64 | 4.5 | 0 of 53 |
| 24 | 5 | 1, 3, 7, 14, 30 | 76 of 80 | 9 | 3 of 53 |
| 45 | 3 | 2, 7, 21, 60 | 53 of 64 | 4.5 | 0 of 37 |
| 45 | 3 | 1, 3, 7, 14, 30 | 76 of 80 | 7.5 | 0 of 37 |
| 45 | 5 | 2, 7, 21, 60 | 54 of 64 | 7.5 | 0 of 50 |
| 45 | 5 | 1, 3, 7, 14, 30 | 76 of 80 | 7.5 | 0 of 50 |

**Reading:**

- The 60-day step mostly falls after a 3-month track ends. 1/3/7/14/30 keeps almost every review inside the track.
- The new ladder's 1-day step is the session-opening recall of the last lesson, so in practice it costs nothing extra. The simulation counts it anyway, so its peaks are an upper bound.
- On the few overloaded days, the extra reviews move to the next session (most overdue first, safety first). They're never dropped, and they don't push new material on more than those days.

**Limits:** this is a static simulation of the planned pace. Real learners skip days and fail reviews. The property tests in §17 cover those cases.

**12-minute sessions:** the engine finds **no fit** for AI From Zero in 3 months at 12 minutes. That's today's behaviour: it offers alternatives instead. Decision in §19.

**Adaptive rule** (it extends `review_schedules`; there is no second engine):

| Review outcome | Next review |
|---|---|
| Recalled (both questions right first time) | The next step of the ladder |
| Not recalled | Back one step (at least 1 day), with the corrective explanation shown. Mastery is unaffected; the skill shows *refresh due*. |
| After the 30-day step | The skill graduates. Safety skills keep a 30-day maintenance review while the plan runs. |
| Missed | Rolls to the next study day; never dropped (as [15 §5](./15-mobile-and-microlearning-architecture.md#5-review-scheduling) already says) |

Recall outcomes come from server-graded questions. Flashcard self-ratings stay as formative practice and never decide a step.

## 8. Session budget rules

The order in which a session is filled, within its 12, 24 or 45 minutes:

1. **Recall**, up to the format's recall budget (3, 5 or 8 minutes): the last lesson's recall, then due reviews, oldest due first, safety first. Whatever doesn't fit rolls forward.
2. **Remediation** for a skill whose mastery wasn't shown, if any.
3. **New work** from the roadmap, prerequisites permitting, in roadmap order; long lessons continue in parts, as now.
4. **Explain and Reflect** minutes are always kept.

New material is what moves later, never recall and never safety topics. Required minutes never exceed the session, and never 45, as today.

## 9. Missed days, catch-up and prior knowledge

- **Missed days:** sessions are built from the record, not from a date-bound task list. After a gap, the next session continues where the learner stopped. Due reviews come first, but the recall budget limits how much of them; there's no pile of overdue sessions.
- **Catch-up** (02B.3): an optional extra session on a non-study day. It's built by the same `composeDay`, with no new rules.
- **Prior knowledge:** placement credit (§6); test-out in 02B.3.
- **Never removing progress** (requirement 15): completions, check results, evidence and mastery are append-only. Re-planning keeps them ([15 §6](./15-mobile-and-microlearning-architecture.md#6-plans-changing-over-time)). Missing a day or failing a review never deletes or downgrades anything.

## 10. Practical work, explanations and the journal

**Content model** (a new `CONTENT_MODEL_VERSION`):

- `ExerciseBlock.goalHint?: Partial<Record<ProfessionId, string>>`, plus a generic fallback: "Use a task from your own work as a {profession}." Plain text, no AI. Requirement 5.
- `ExerciseBlock.evidence: ("text" | "code" | "link")[]`: what the learner may submit. Code is allowed only in technical lessons, as now.
- `LessonContent.explain`: the four prompts, with minimum lengths (defaults supplied, so lessons don't all need custom text).
- `LessonContent.recall: KnowledgeCheckBlock[]`: **server-graded recall and mastery questions: 9 per lesson for `reviewed`, at least 3 to be playable (§0, decision 4)**, kept separate from the practice checks. Answers stay on the server, as now. The validator gains rules for each.

**Journal entry** (requirements 7 and 8):

| Field | Rule |
|---|---|
| text | Up to 8,000 characters, plain text |
| code | Up to 16,000 characters; a language from a fixed list; never executed or rendered as HTML |
| link | `https` only, up to 500 characters; shown as text with a warning, and never fetched by the server (no link previews) |
| explanation | Four answers, 20–1,000 characters each |
| attachments (02B.3) | A private Storage bucket, one folder per user under RLS; PNG, JPEG or PDF; 5 MB each, 3 per entry; downloaded through signed URLs only |
| visibility | Private. Shared to the Porch only by an explicit action (02B.3). |

The journal is a read view over evidence, explanations and reflections, grouped by skill. It is never sent to AI, analytics or logs.

## 11. Feedback without AI scoring

- **Automatic:** server-graded checks only (deterministic keys).
- **Self-assessed:** exercise criteria and the explanation minimums, labelled as self-assessed.
- **Human** (02B.3): an `evidence_reviews` table. A reviewer role, initially the owner, records a rubric result and a comment, and the label becomes "Reviewed by a mentor".
- **AI Mentor:** the learner may ask it about their own work. Its answer is advice, never stored as a score.

## 12. Ready for XP and milestones later

- Every countable achievement is already a verified, append-only row:
  - `completion_events`;
  - `knowledge_check_results`;
  - `recall_results` (new);
  - `journal_entries` (new);
  - `skill_mastery` (new).
- In 02B.3, a read-only view, `learning_events`, unions them as `(user_id, kind, ref, occurred_at)`. Future XP and milestone achievements are then a pure function over that view, with no new write path, so XP can never be awarded for an unverified claim. Goal-based weighting would use the learner's outcomes from `learner_profiles`.
- Nothing about XP is built or shown now.

## 13. React Native compatibility

- The new blocks (`recall_check`, `explanation`, `evidence`) are plain data inside `PlayerScript`. Their completion rules go into `blockStatus` and `stepDone`, which are shared.
- New routes follow the v1 rules: bearer or cookie identity, `supabaseAsLearner`, `clientEventId` on every mutation, additions to `contracts.ts` only.
- `sync_events.kind` gains `recall_answer`, `journal_entry` and `explanation`, so offline answers and evidence queue the same way.
- Attachments upload directly to Storage with a short-lived signed URL, which works the same from Expo.

## 14. Data model: migration 0700 (design; local stack first)

All of it is additive, with RLS on, explicit column grants and owner-stamped `user_id`. Rollback in `supabase/rollback/`. Nothing is dropped.

| Object | Kind | Purpose | Learner can |
|---|---|---|---|
| `private.lesson_check_keys.purpose` | column, `practice` \| `recall` | Recall keys sit next to practice keys | nothing |
| `recall_results` | table, append-only | One row per recall answer: session, skill, check, attempt, correct, `revealed` | read |
| `skill_mastery` | table, append-only | `(user_id, skill_id, source: placement \| demonstrated \| test_out \| reviewed, lesson_version, session_id, at)`; unique per user, skill and source | read |
| `journal_entries` | table | Structured evidence (§10) per session and block; versions kept with `superseded_by` | read; insert; edit own text while the session is open |
| `review_schedules` | new columns `step`, `outcome`, `next_id` | The adaptive ladder | read |
| `submit_recall(...)` | function, definer | Grades recall answers; refuses questions not in the issued session | execute |
| `submit_evidence(...)` | function, definer | Validates lengths, link scheme and allowed kinds; writes `journal_entries` | execute |
| `evaluate_mastery(...)` | function, internal | Called by `complete_session`; writes `skill_mastery` | none directly |
| `complete_session` | replaced function body | Also checks `recall`, `explanation` and `evidence` requirements, closes due reviews it covered and creates their next steps, and calls `evaluate_mastery` | execute (unchanged) |
| `credit_placement(...)` | function, issuer-only | Writes `source = 'placement'` rows when a plan is issued | none |
| 02B.3: `evidence_reviews`, Storage bucket `evidence`, view `learning_events` | — | §10–12 | — |

## 15. API v1 additions (additive)

| Route | Purpose |
|---|---|
| `POST /api/v1/me/sessions/:id/recall` | `{ skillId, checkId, optionId, clientEventId }` → graded result; explanation only when right or after the answer is revealed |
| `PUT /api/v1/me/sessions/:id/journal/:blockId` | `{ text?, code?, language?, link?, explanation, clientEventId }` |
| `GET /api/v1/me/journal?skill=&cursor=` | The learner's own entries |
| `GET /api/v1/me/progress` | Already designed; returns the four signals separately, plus *refresh due* and *behind the roadmap* |
| `GET /api/v1/me/skills` | For each skill: locked, available, completed, demonstrated or credited, refresh due; with the reason it's locked |

## 16. Versioning

| Change | Bump |
|---|---|
| Recall slot instead of placed reviews; new stage minutes | `ENGINE_VERSION` |
| New review ladder | `ENGINE_VERSION` (`SPACED_REVIEW_OFFSETS` applies to legacy plans only from then on) and every lesson's `review.offsetsDays`, so each lesson `version` and `LESSONS_VERSION` |
| Recall pools, explanation prompts, goal hints | each lesson's `version`, `LESSONS_VERSION`, `CONTENT_MODEL_VERSION` |
| New blocks and the composition step | `ASSEMBLY_VERSION`; new `PROGRESSION_VERSION`, recorded in each plan revision's `versions` |
| v1 routes and fields | additive only |

Legacy fingerprints stay pinned. Microlearning plans issued before Part B keep their pinned versions until re-planned.

## 17. Testing plan

**Unit and property tests** (Vitest, synthetic records only):

- `composeDay` is deterministic: the same plan, record, date and versions give the same composition, checked over random records.
- **Capacity:** required minutes never exceed the session or 45; recall never exceeds its budget; overflow reviews roll forward and are never dropped.
- **Ordering:** recall comes first; the first session has no previous-lesson recall; remediation comes before new work.
- **Gating:** no task whose hard prerequisites aren't mastered or credited is ever issued, over random graphs and records. Parallel branches keep moving.
- **Safety:** safety skills are never credited by placement alone; their reviews are never dropped or deferred past the next session.
- **Time zones:** due dates fall in the plan's zone. Checked across DST changes, and for Pacific/Kiritimati and America/Los_Angeles.
- **Missed days:** gaps of 1, 7 and 30 days produce a valid next session, with no backlog beyond the recall budget.
- **Monotonicity:** no record change ever removes completion or mastery; a failed review only changes review state.
- **Review ladder:** recalled → next step; missed → one step back; graduation after 30; safety maintenance.
- **Content:** each `reviewed` lesson has at least 9 distinct recall questions (3 for `preview`), explanation prompts and evidence kinds, and no links. `toPublicLesson` strips recall answers.
- **Client boundary:** the progression layer and the recall pools are never imported by client components (the existing boundary test is extended).
- The review simulation in §7 becomes a regression test with these thresholds.

**Database tests** (`yarn test:db`, fresh local stack):

- Only definer functions write `recall_results`, `skill_mastery` and the review steps; the learner has no write grant.
- Cross-account calls on every new function and route are refused, and answer as not found.
- `complete_session` gives mastery only with first-try check results and evidence. Revealed answers never count.
- Replays with the same `clientEventId` are idempotent.
- Links that aren't `https` and oversized fields are refused.
- Rehearse migration 0700 plus its rollback, and backup and restore.

**Integration** (two-account, local stack):

- Learner A completes the Day 1 lesson. The next session opens with recall; a failed mastery attempt gives remediation; a later pass unlocks the dependants.
- B can't read A's journal, results or mastery.
- Web and bearer (mobile-style) clients get the same `today` for the same record.

**Smoke** (390 and 1440 px, accessibility helper):

- The recall step, the Explain step, the journal page, and the Progress screen with the four signals.
- The locked-skill message with its reason.
- No horizontal overflow.

**Production:** a 19f-style checklist with two new test accounts, run only after you turn on `LEARNING_PERSISTENCE_ENABLED`.

## 18. Implementation plan

**Phase 02B.2 Part B: launch scope, AI From Zero** (each step ends with its tests passing):

| Step | Work | Depends on |
|---|---|---|
| B0 | Part A accepted (19f) and this plan approved | You |
| B1 | Persistence routes from [15 §4.2](./15-mobile-and-microlearning-architecture.md#42-version-1-for-saved-progress-contract-02a-built-in-02b2-part-b-local-stack-only): plan, today, checks, evidence, reflection, complete, behind `LEARNING_PERSISTENCE_ENABLED` | B0 |
| B2 | Content: recall pools of 9 per lesson, month 1 first (about 54 questions), then the rest (about 90); explanation prompts, evidence kinds, goal hints; drafted as `preview`, then your review | B0, in parallel with B1 |
| B3 | Progression layer (`composeDay`), recall-first order, recall budget, first-lesson exemption, the 1/3/7/14/30 ladder; engine reserves the recall slot | B1 |
| B4 | Migration 0700 (recall, mastery, journal, review steps) and the new `complete_session`; local stack, rehearsals | B3 |
| B5 | Player: `recall_check`, `explanation`, `evidence` blocks; Progress screen; journal page | B3, B4 |
| B6 | Full test list, report 21, a production runbook for 0700, your approval; then 0700 on production and the flag on | B1–B5 |

**Phase 02B.3: after launch**

- Attachments (private Storage).
- Human evidence reviews.
- Test-out.
- Catch-up sessions.
- Profession-specific goal hints for every lesson.
- The `learning_events` view.
- The methodology for AI for Marketing.

Then gamification design: goal-based XP and milestone achievements over `learning_events`.

**Timeline honesty:**

- B1–B6 is roughly two weeks of focused work, plus your content review, and today is 26 December.
- Hard gating on 9 January holds only if Part A is accepted this week and the recall questions are reviewed by about 5 January.
- The fallback keeps the launch date: ship B1, B2, B3 and B5 with **soft gating**. Locked skills show as "recommended after X" but can still be opened. The same records are kept, so switching hard gating on later is a configuration change, not a migration.

## 18a. Implementation notes (26 Dec, B1–B5 built on the local stack)

What was built is recorded in [21](./21-phase-02b2-part-b-implementation-report.md). Where it differs from this design:

1. **The engine was not changed.** §18 B3 said the engine would reserve the recall slot. Instead, `composeDay` (`lib/learning/progression/`) reserves it when composing saved sessions, and ignores the engine's planned review tasks. No `ENGINE_VERSION` bump; legacy fingerprints unchanged. The roadmap and PDF still show the planned review days (limitation in 21 §7).
2. **No new `evidence` block.** Practical work uses the existing exercise and project evidence (`exercise_evidence`); `journal_entries` holds only the four-part explanation. Text, code and link evidence kinds as separate journal fields are deferred with attachments (02B.3).
3. **No separate `evaluate_mastery` function.** The mastery rule runs inside `complete_session`; `issue_plan` writes placement credit.
4. **Exhausted pools** go to *Needs a mentor review*. B6 replaced the SQL-only sign-off with a minimal mentor screen (`/app/mentor`, mentors listed in `private.mentors`, audit trail; 21 §1 B6).
5. **Missed past days are never issued.** B6 added resume (14 days), catch-up days and the adaptive schedule with a projected finish (`progression/schedule.ts`).
6. **Decision 10 (6-month, 12-minute AI From Zero option) is deferred (B6).** A 6-month draft fits 4–5 study days a week but only 18–38% of 3-day schedules, because essentials must come in month 1; it needs your decision on that rule (21 §1 B6). Until then 12-minute learners get the "doesn't fit" screen.
7. All 16 lessons are still `preview`, so nothing hard-gates until you mark lessons reviewed (B6 change to decision 6).

## 19. Decisions for you (answered 26 Dec: see §0)

1. **Approve this design** as the scope of Part B (launch) and 02B.3.
2. **Review intervals:** 1, 3, 7, 14 and 30 days for new plans, with adaptive steps and legacy plans unchanged. *Recommended.*
3. **Gating on 9 January:** hard gating, or soft gating at launch with hard gating once the recall questions are reviewed. *Soft first is recommended, given the dates.*
4. **Mastery rule:** 2 of 3 first-try recall questions plus self-assessed evidence, labelled "Demonstrated". Human review later adds "Reviewed by a mentor".
5. **12-minute sessions for AI From Zero:** they don't fit the track's only duration (3 months). Choose one:
   - add a 6-month option for AI From Zero (no new content, a new template version);
   - recommend 24 minutes for this track;
   - keep the current "no fit, choose an alternative" screen.
6. **Content review:** about 64 new recall questions to review before hard gating.
7. **Persistence flag:** turning on `LEARNING_PERSISTENCE_ENABLED` on production needs your explicit approval after B6, as today's gate requires.
