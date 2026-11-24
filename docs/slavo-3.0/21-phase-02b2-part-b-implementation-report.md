# 21. Phase 02B.2 Part B: persistence, mastery-based progression and the student workspace

For the owner, 26 Dec 2026. Covers B1–B5 of [20 §18](./20-mastery-learning-design.md#18-implementation-plan). B1 and B2 were reported in chat on 26 Dec and approved; this report records them alongside B3, B4 and B5.

**Status: QA-ready on the local stack. Nothing is on production.** Migration 0700 is not applied there, `LEARNING_PERSISTENCE_ENABLED` is off there, nothing was deployed, committed or pushed. Every result below comes from the local disposable Supabase stack (`slavo-local`, Postgres 15). There is no staging project, so no result here is a staging or production pass.

## 1. What was built

### B1. Persistence (v1 learner API)

All behind `LEARNING_PERSISTENCE_ENABLED` (exactly `"true"`; on only in `scripts/test/local-app.mjs`):

| Route | What it does |
|---|---|
| `GET/PUT /api/v1/me/profile` | Profile and the optional learning goal (≤ 200 characters) |
| `GET/POST /api/v1/me/plan` | Save a plan from a signed placement handoff; a retried save (same `clientEventId`) returns the saved plan |
| `GET /api/v1/me/today` | Today's session: stored session first, otherwise composed and issued (B3) |
| `POST /api/v1/me/sessions/{id}/checks` | Practice knowledge checks, graded in the database |
| `PUT /api/v1/me/sessions/{id}/evidence/{blockId}` | Exercise and project evidence |
| `PUT /api/v1/me/sessions/{id}/reflection` | Reflection |
| `POST /api/v1/me/sessions/{id}/complete` | Completion, decided by `complete_session` from stored requirements |
| `GET /api/v1/me/progress`, `/reviews`, `/roadmap` | Progress signals, the review ladder, the PDF |

### B2. Content

- 144 recall questions for AI From Zero: 9 per lesson, 16 lessons, all `status: "preview"`. They live in `lib/learning/content/recall/` (server-only) and never reach the browser; the open practice-check API can't grade them.
- Explanation prompts (four parts) and practical work for every lesson.

### B3. Mastery-based progression (`lib/learning/progression/`, pure)

`composeDay(plan, record, date, lessons)` composes each study day from the **roadmap** (the unchanged engine), the **verified learner record** (from the database) and the **date**. Same inputs, same session (`PROGRESSION_VERSION = progression.2026-12-27.1`).

Order inside a session:

1. **Recall first.** The previous completed lesson (its first review) comes first, then safety skills, then the most overdue reviews. Two questions per review; one item per skill. Budget: 12 min → 3 min and 2 items; 24 → 5 and 3; 45 → 8 and 5. The very first session has no recall.
2. **Practise again** (remediation) for the oldest skill whose mastery check failed, safety skills first: a corrective explanation of the missed questions, the lesson summary, a targeted worked example, a practical retry and 3 **unseen** questions. When fewer than 3 unseen questions remain, there's no automatic retry: the skill shows *Needs a mentor review* and only the owner-only `private.record_mentor_review` can record it.
3. **New work** in roadmap order. A task whose hard prerequisite isn't demonstrated or credited is not issued; a skill whose own prerequisite is pending is skipped, so parallel branches keep moving. It stops at the first task that doesn't fit.
4. **Show what you understood** after the last practice part of a lesson: 3 first-try mastery questions and the four-part explanation.
5. **Reflect.**

Rules:

- **Gating** ([20 §0](./20-mastery-learning-design.md#0-owner-decisions-26-dec)): *hard* if the lesson is reviewed or the skill is a safety skill; *guided* otherwise, labelled "Recommended after X. This lesson is in preview, so it doesn't wait for your check on that lesson."
- **Mastery** (*demonstrated*): at least 2 of 3 mastery questions right on the first try, each one counting, plus a saved explanation with all four answers of at least 20 characters. A question the learner has seen before (a recall result or a practice check on the same question) never counts.
- **Placement credit** (*credited*): skills the signed placement marks as known, never safety skills.
- **Review ladder** 1 → 3 → 7 → 14 → 30 days. Recalled: up one step. Not recalled: back one step (minimum the 1-day step). After the 30-day step the skill graduates; safety skills keep a 30-day maintenance review. A missed review is never a failure; it waits and comes back in recall.
- **Review dates come from activity:** the next review is due from the later of the session's date and the day it was actually completed in the plan's time zone, not from the original calendar.
- **Budgets hold.** Recall, remediation, work, mastery, explanation and reflection fit the 12/24/45 minutes. Recall that doesn't fit moves to the next session (counted and shown), except safety reviews. To guarantee progress, non-safety recall is dropped before the first task.
- **Missed days:** a past day is never issued late. Today's session takes the overdue reviews within its budget and says how many study days the learner is behind. Future days are previews.
- **History is permanent:** completion and mastery are never removed; a failed review changes only review state.

Engine: **unchanged**, no `ENGINE_VERSION` bump. The B2 report expected a new engine version; it wasn't needed because progression is a separate layer over the roadmap. Legacy fingerprints pass unchanged. `ASSEMBLY_VERSION` → `assembly.2026-12-27.1`.

### B4. Migration 0700 (`supabase/migrations/20261227000700_mastery_progression.sql`, rollback in `supabase/rollback/`)

| Object | What it does | Learner can |
|---|---|---|
| `learner_profiles.learning_goal` | Optional goal, ≤ 200 characters | read, write own |
| `plan_revisions.client_event_id` | Repeat-safe plan saving | — |
| `issue_plan` (12 args) | Stores the plan; credits placement (never safety) | — (service role only) |
| `issue_session` (11 args) | Stores the session's script and requirements; check keys carry `purpose` (`practice` / `recall`) | — (service role only) |
| `recall_results` | Append-only recall answers with `counts`; one per block and per question in a session | read own |
| `skill_mastery` | Append-only; unique per user, skill and source (`placement`, `demonstrated`, `reviewed`, `test_out`) | read own |
| `journal_entries` | The four-part explanation (≤ 8 KB); one per block | read own |
| `review_schedules` + `step`, `outcome`, `next_id`, `closed_session_id`, `closed_at` | The adaptive ladder | read own |
| `submit_recall(session, block, option)` | Grades from the stored key; one attempt (a replay returns the recorded result); advisory lock per learner and question; refuses a closed session (55000) | execute |
| `submit_explanation(session, block, answers)` | Validates prompt keys, ≤ 1000 characters each, no control characters | execute |
| `complete_session` (replaced) | Adds the `recall` and `explanation` requirements; closes due reviews and opens the next step; starts first reviews; awards `demonstrated` once (`on conflict do nothing`) | execute |
| `private.record_mentor_review` | Owner-only mentor sign-off | nothing (revoked from every API role, including the service role) |

RLS is on for the three new tables; learners have `select` only; there are no write grants. Every write goes through a `SECURITY DEFINER` function with `search_path = ''` that takes identity from `auth.uid()` and the requirement from the stored session. A forged insert or update returns 42501; another learner's session is "not found" (P0002 → 404).

Routes added: `POST /sessions/{id}/recall`, `PUT /sessions/{id}/explanation/{blockId}`, `GET /api/v1/me/skills`, `GET /api/v1/me/journal`. `today`, `progress` and `complete` gain additive fields (`composition`, `mastery`, `recall`, `reviews`, `behindDays`, `demonstrated`). `contracts.ts` changed additively; `API_VERSION` stays `v1`.

Release SQL: `docs/slavo-3.0/sql/release-02b-0700-preflight.sql` (read-only) and `release-02b-0700-postcheck.sql` (13 checks). The runbook has a 0700 section ([runbook §0700](./sql/release-02b-runbook.md#migration-0700-part-b-not-approved-yet)).

### B5. Student workspace (`/app/*`, signed in)

| Page | Content |
|---|---|
| `/app/today` | Goal, today's session with what it starts with (recall, practise again, locked skills, days behind), missed-day / caught-up / rest-day messages, milestones; plays the saved session; **Record session** at the end shows the skills demonstrated and the reviews scheduled |
| `/app/journey` | Months and milestones, each skill's state (Available, Locked with the reason, Completed, Practise again, Needs a mentor review, Demonstrated, Credited), safety labels, PDF download |
| `/app/review` | Due, upcoming and done reviews |
| `/app/progress` | Four separate signals: Completed, Recall, Demonstrated, Refresh due; plus consistency and milestones |
| `/app/journal` | The learner's explanations by skill |

- The lesson player gained a saved mode (answers save to the account, "Saved to your account."), one-try recall questions ("You've seen this question before…" for a seen question) and the explanation panel. The unsaved `/start` preview is unchanged.
- `/start`: a signed-in learner can **Save this plan** (with an optional goal). A visitor still gets the unsaved preview.
- No refactoring of existing pages beyond the player's optional `server` prop and the workspace navigation.

## 2. Decisions applied

All 13 owner decisions of [20 §0](./20-mastery-learning-design.md#0-owner-decisions-26-dec). Implementation choices:

1. Progression is a layer over the engine, not a second engine (decision 13). Legacy plans keep their schedules.
2. Sessions are issued for today only; the issued script is immutable and stores its composition summary.
3. Recall questions get one attempt; the database decides `counts`.
4. Locked lessons are never issued, and recall, check and explanation calls are refused for blocks not in the issued session.
5. Mastery is `on conflict do nothing`: concurrent completions can't award it twice.
6. The mentor-review function exists but is reachable only by the owner (SQL editor).

## 3. Files

**New:** `lib/learning/progression/{compose,script}.ts`; `lib/learning/api/client.ts`; `components/Learning/workspace/*` (Today, Journey, Review, Progress, Journal, GoalCard, states, `useV1`); `app/(workspace)/app/{today,journey,review,progress,journal}/page.tsx`; `app/api/v1/me/{skills,journal}/route.ts`; `app/api/v1/me/sessions/[sessionId]/{recall,explanation/[blockId]}/route.ts`; `docs/slavo-3.0/sql/release-02b-0700-{preflight,postcheck}.sql`; `scripts/content/recall-review.ts`; `docs/slavo-3.0/content-review/21a-recall-question-review.md`; `tests/unit/progression.test.ts`; `tests/integration/workspace.spec.ts`.

**Changed:** migration 0700 and its rollback; `lib/learning/microlearning/{player,assemble}.ts`; `lib/learning/persistence/{requirements,issuer.server,learner.server,parse}.ts`; `lib/learning/api/contracts.ts`; the complete route; `components/Learning/player/LessonPlayer.tsx`; `components/Learning/onboarding/{PlanPreview,StartWizard}.tsx`; `app/(workspace)/layout.tsx`; `tests/db/security.test.ts`; `tests/integration/persistence.spec.ts`; `tests/unit/persistence.test.ts`; `scripts/db/rehearse-local.sh`; `scripts/db/rehearse-release-local.sh`.

## 4. Screenshots

`docs/slavo-3.0/screenshots/phase-02b2-part-b/`, synthetic learner, local stack: `today`, `today-player`, `journey`, `review`, `progress`, `journal` at 390 and 1440 px, and `today-no-plan-390`.

## 5. Test results (local stack only)

Run on 26 Dec on the local disposable stack (`slavo-local`, Postgres 15), each database suite on a freshly reset database. Synthetic accounts only.

| Check | Result |
|---|---|
| `yarn typecheck` | Pass |
| `yarn lint` | 0 errors; 75 warnings, all in files this phase didn't touch (none in changed or new files) |
| `yarn test` (Vitest) | 311 passed, 25 files (includes 17 progression tests; legacy plan fingerprints unchanged) |
| `yarn test:db` | 36 passed |
| `yarn test:integration` | 21 passed, 2 skipped (the opt-in live OpenAI and Stripe test-mode specs) |
| `yarn test:smoke` | 112 passed (production build on port 3100 against the local stack) |
| `scripts/db/rehearse-local.sh` | Pass: 28 checks, including 0700 rollback (objects gone, `complete_session` back to 0300) and re-apply (RLS, no learner write grants, anon can't execute) |
| `scripts/db/rehearse-release-local.sh` | Pass: 36 checks; 0700 on production's schema (0600): pre-flight ready, apply, service-role-only issuing, 0700/0600/release post-checks, rollback, re-apply |
| `scripts/db/backup-restore-local.sh` | Pass: rows, RLS, policies, column and function grants identical after restore |
| `yarn build` | Not run on its own: it fails by design while the `.env` database lacks migrations 0200–0400. The smoke and integration runs build the app against the local stack |

One smoke failure found and fixed during this run: the player's refactor had replaced the typographic apostrophe in the unsaved-preview completion message, so the onboarding test's text no longer matched. The text is restored and smoke passes.

Requirement coverage:

| Requirement | Where it's tested |
|---|---|
| Recall first; previous lesson first; first session exempt | unit `progression` (composition), integration test 5 |
| 1/3/7/14/30 ladder, from actual activity | unit (ladder, gaps), `test:db` (failed review → step 0 due next day; recalled → step 1, +3 days) |
| Prerequisite unlocking; hard gating of reviewed and safety skills | unit (hard gating, dependants of a failed safety lesson) |
| Corrective explanation, example, practical retry, unseen questions | unit (remediation uses only fresh questions; script shape) |
| Revealed answers never count | `test:db` (seen questions count false → no mastery) |
| History preserved | unit (monotonic history), `test:db` (append-only triggers, forged updates refused) |
| 12/24/45 budgets | unit (capacity over random learners and all formats, overflow deferral) |
| Legacy schedules unchanged | unit (legacy fingerprints) |
| No duplicate sessions or mastery under concurrency | `test:db` (5 concurrent answers → 1 row; 3 concurrent completions → 1 completion, 1 mastery row), integration (5 simultaneous `today` → 1 session) |
| Locked content not reachable by API | issuer never issues it (unit); `test:db` (recall without a stored key → refused); integration (a recall question or explanation not issued in the learner's own session → 400 with no grading or answer; another learner's session → 404) |
| Missed days, time zones | unit (1-, 7-, 30-day gaps; Kiritimati, Los Angeles, DST); integration (a past date has no session) |
| Exhausted pools | unit (→ needs mentor review, no automatic retry) |
| Assessment failures | unit, integration (wrong first answer, replay, mastery failure then remediation) |
| Cross-account isolation | `test:db` (P0002 for another learner), integration (second learner gets 404 and an empty journal) |
| Migration rollback, re-apply, backup restore | `rehearse-local.sh`, `rehearse-release-local.sh`, `backup-restore-local.sh` |

## 6. Content readiness

- **All 16 AI From Zero lessons and all 144 recall questions are `preview`.** None is reviewed. The questions were drafted with AI-assisted authoring in the repository and need your review.
- **Review document:** [`content-review/21a-recall-question-review.md`](./content-review/21a-recall-question-review.md): every question with its objective, options, the correct answer marked, the explanation and a review checkbox. The **18 flagged questions** are highlighted with a suggested focus. Regenerate it with `node_modules/.bin/jiti scripts/content/recall-review.ts`.
- It contains the answer keys. It's in `docs/`, which the site never serves, and the same keys are already in the server-only source; keep the repository private.
- **Launch blocker for hard gating:** the three safety lessons (Protect confidential information, Verify AI-generated claims, Keep a person responsible for AI-assisted decisions) hard-gate now, as decided, but their questions must be reviewed before release (requirement 6). Until you mark lessons reviewed, every other lesson is guided.

## 7. Limitations

1. **The roadmap and PDF still show the original review days** (the engine's planned `spaced_review` tasks). Actual reviews are adaptive and appear on Today and Review.
2. **No catch-up sessions.** A learner who falls behind gets today's session with overdue recall and a "days behind" note; the plan's end date doesn't move. Re-planning stays manual (02B.3).
3. **Public lesson pages** (`/lessons/<id>`) still show lesson content without answers, as before; locked means "not issued in a saved session", not hidden from the marketing preview.
4. **Flashcard ratings** reload as "again" after a page refresh (the rating isn't stored).
5. **Mentor review** is a SQL function for the owner; there is no mentor screen.
6. **Explanations are self-assessed** (decision 12: no AI grading).
7. AI for Marketing isn't on the mastery path yet (launch scope is AI From Zero).
8. Locally each page logs a 404 for `/_vercel/speed-insights/script.js`; that script exists only on Vercel.

## 8. Security status

- The issuer still calls only `issue_plan` and `issue_session`. No new service-role use.
- Answers, recall keys, option feedback and explanations stay on the server; the integration test checks every browser response for answer fields.
- New tables: RLS on, select-only for owners, no write grants, append-only triggers; anon can't execute any new function (checked in the rehearsal).
- Client components import no lesson library, recall bank, engine, persistence or `.server` module (unit test).
- No secrets were printed; tests use synthetic accounts only. RLS wasn't disabled and no earlier exposure was reopened.

## 9. Owner actions

1. **Review the content:** the 144 questions (the 18 flagged first), the three safety lessons, then mark the lessons you approve as reviewed (`status: "reviewed"` plus a lesson version bump).
2. **Confirm the GitHub repository is private** (answer keys).
3. **Approve or decline** each production step, separately: migration 0700 (runbook §0700), turning on `LEARNING_PERSISTENCE_ENABLED`, and the deploy. The code is safe to deploy without 0700 while the flag is off; **0700 must be applied before the flag is turned on.**
4. Agree the QA plan for 4–6 Jan (synthetic accounts and scenarios below).

### Synthetic QA scenarios (4–6 Jan, local stack or production test accounts you create)

1. New learner, beginner placement, 12 min: first session has no recall; mastery and explanation at the end of the first lesson's practice.
2. Next day: starts with recall of that lesson.
3. Fail a mastery check (answer 2 of 3 wrongly): next session has Practise again with unseen questions; the safety lessons that depend on it stay locked.
4. Skip 7 days: today shows days behind and overdue recall within budget; no back-dated sessions.
5. Two tabs completing at once: one completion, one mastery record.
6. Second account: can't open the first account's session id (404), sees an empty journal.
7. 390 px phone and 1440 px desktop on every `/app/*` page.

## 10. Next phase

**B6 (QA-ready beta, 3 Jan):** your content review and fixes, independent QA on 4–6 Jan with the scenarios above, bug fixes. Then, only with your approval: 0700 on production (backup, pre-flight, run, post-check), the deploy, and turning on persistence, for a conditional launch on 7 Jan. Then 02B.3 (attachments, mentor screen, catch-up, test-out, AI for Marketing). Stopped here for your review.
