# 06 — Data Model

Status: **proposed, not applied.** It extends [`../slavo-2.0/08-learning-engine-design.md`](../slavo-2.0/08-learning-engine-design.md) and is subject to the readiness gate in [`../slavo-2.0/07-supabase-readiness.md`](../slavo-2.0/07-supabase-readiness.md). Names must be reconciled with a schema export of the deployed database before any migration is written.

## 1. Principles

1. **Additive only.** No existing table (`profile`, `porch`, `porch-comments`, `comments`, `sources`, `notifications`, `user_activity`, `contact_messages`) is dropped or rewritten. Existing blog Markdown and user rows are preserved.
2. **Identity = `auth.users.id` (UUID).** No new user tables; no email as a key in new tables.
3. **Catalog content is versioned.** Learner records point to exact versions, so history stays interpretable.
4. **One set of learner tables for all academies.** No per-academy tables.
5. **Private by default.** Learner tables are owner-scoped by RLS; public reads only go through published catalog tables and explicit share records.
6. **Separate signals.** Completion, consistency and proficiency live in different tables and are never collapsed into one score.

## 2. Catalog (published content)

**Implemented as typed data in `lib/learning/catalog/` (Phase 01A, catalog version `2026-12-17.1`).** It will move into these tables when content editing moves out of code, and the table shapes stay the same either way. The typed `Track` also carries `professions`, `levels`, `durationsMonths`, `outcomes`, `prerequisiteSkills`, `exampleProjects` and an availability note, which `track_versions.template` will hold.

| Table | Key fields | Notes |
|---|---|---|
| `academies` | `id`, `slug` unique, `title`, `description`, `position`, `status` | 4 rows |
| `professions` | `id`, `slug` unique, `title` | Enum source for onboarding |
| `tracks` | `id`, `slug` unique, `academy_id` FK, `title`, `description`, `audience` (`technical`, `non_technical`, `mixed`), `coding_level` (`none`, `optional`, `required`), `availability` (`planned`, `preview`, `available`), `is_paid`, `position` | Replaces 2.0 `learning_paths` (same concept, renamed). Keep `ai-from-zero` slug. |
| `track_versions` | `id`, `track_id` FK, `version`, `published_at`, `template` JSONB | Pins the template used by plans |
| `skills` | `id` (text, e.g. `ai.verify-claims`), `title`, `outcome`, `success_criterion`, `scope`, `requires_coding`, `estimated_learn_min`, `estimated_practice_min`, `estimated_review_min`, `version` | |
| `skill_professions` | `skill_id`, `profession_id` | Empty = all |
| `skill_dependencies` | `from_skill_id`, `to_skill_id`, `kind` (`hard`, `soft`) | PK `(from, to)`; acyclic check at catalog build |
| `skill_alternatives` | `skill_id`, `alternative_skill_id`, `reason` (`no_code_substitute`) | For the coding gate |
| `modules` | `id`, `slug`, `title`, `scope` | Universal / profession / technical / non-technical |
| `module_skills` | `module_id`, `skill_id`, `position` | |
| `track_modules` | `track_version_id`, `module_id`, `kind` (`required`, `elective`), `pool`, `position` | |
| `lessons` | `id`, `skill_id`, `profession_id` nullable (variant), `version`, `title`, `content` (Markdown), `estimated_minutes` | 2.0 lesson shape |
| `exercises` | `id`, `skill_id`, `profession_id` nullable, `level` (`no_code`, `low_code`, `code`, `any`), `instruction`, `criteria` JSONB, `grading` (`answer_key`, `rubric_self`), `version` | Answer keys server-only |
| `project_templates` | `id`, `track_id`, `profession_id` nullable, `kind` (`project`, `capstone`), `brief`, `milestones` JSONB, `skills` text[] | |
| `assessment_items` | `id`, `version`, `skill_ids` text[], `tracks` text[], `professions` text[], `requires_coding`, `difficulty` 1–3, `type`, `prompt`, `options` JSONB, `feedback`, `status` | **`answer_key` in a separate table** below |
| `assessment_item_keys` | `item_id`, `version`, `answer_key` JSONB | Not readable by `anon`/`authenticated` |
| `assessment_blueprints` | `track_version_id`, `pools` JSONB, `min_items` 6, `max_items` 9 | |
| `resources` | `id`, `url`, `title`, `type`, `cost`, `source` (`slavo_blog`, `external`, `community`), `status`, `verified_by`, `verified_at`, `recheck_after` | Existing `sources` rows can be imported as `candidate` |
| `resource_skills` | `resource_id`, `skill_id`, `profession_id` nullable | |

## 3. Learner records (private, owner-scoped)

| Table | Key fields | Notes |
|---|---|---|
| `learner_profiles` | `user_id` PK FK, `profession_id`, `professional_background` (≤ 280), `role_level`, `career_objective`, `ai_experience`, `technical_experience`, `coding_preference`, `desired_outcomes` text[] (≤ 3), `duration_months` (3/6/9/12), `daily_minutes`, `weekly_days` 1–7, `preferred_days` int[], `time_zone`, `ai_personalization_consent`, `updated_at` | One row per user. Separate from `profile`, which holds billing. |
| `display_profiles` | `user_id` PK, `display_name`, `avatar_url` | Public-safe identity for the Porch and PDF. Fixes the email-as-identity issue. |
| `assessments` | `id`, `user_id`, `track_version_id`, `blueprint_version`, `bank_version`, `seed`, `item_ids` text[], `status` (`in_progress`, `submitted`, `abandoned`), `started_at`, `submitted_at` | |
| `assessment_responses` | `assessment_id`, `item_id`, `item_version`, `response` JSONB, `score` numeric | PK `(assessment_id, item_id)`; written by the server only |
| `skill_placements` | `id`, `user_id`, `assessment_id`, `skill_id`, `placement` (`skip`, `review`, `learn`), `basis` (`assessed`, `inferred`, `self_rating`, `default`) | **Not proficiency** |
| `learning_plans` | `id`, `user_id`, `track_id`, `status` (`draft`, `scheduled`, `active`, `paused`, `completed`, `archived`), `start_date`, `duration_days`, `time_zone`, `current_version_id` | Lifecycle from the Challenge Engine. Replaces 2.0 `enrollments` (an enrollment = an active plan). |
| `plan_versions` | `id`, `plan_id`, `version`, `created_reason` (`initial`, `profile_change`, `replan`, `catalog_update`), `inputs` JSONB (pinned versions, profile snapshot without free text), `explanations` JSONB, `created_at` | Immutable |
| `plan_milestones` | `id`, `plan_version_id`, `month` 1–12, `title`, `skill_ids` text[], `due_date` | Monthly milestones |
| `plan_weeks` | `id`, `plan_version_id`, `week_index`, `objective`, `skill_ids` text[] | Weekly objectives |
| `plan_items` | `id`, `plan_version_id`, `kind` (`lesson`, `exercise`, `review`, `project_milestone`, `assessment`, `reflection`, `capstone`, `optional`), `ref_id`, `skill_id`, `planned_date`, `minutes`, `required` | Planned work, before scheduling |
| `plan_routines` | as Challenge Engine `challenge_routines` (versioned, `lineage_id`, recurrence, `required`, `estimated_minutes`) | Reflection and review cadences |
| `plan_tasks` | as Challenge Engine `challenge_tasks`: `id`, `plan_id`, `plan_item_id` nullable, `routine_lineage_id` nullable, `original_date`, `assigned_date`, `status` (`pending`, `completed`, `partial`, `skipped`, `rescheduled`, `planned_rest`), snapshot fields | Unique `(plan_id, routine_lineage_id, original_date)` for routine occurrences |
| `plan_task_events` | as `challenge_task_events`: immutable history + `idempotency_key` | Unique `(user_id, idempotency_key)` |
| `plan_status_events` | as `challenge_status_events` | |
| `exercise_attempts` | from 2.0 design, `enrollment_id` → `plan_id` | Private |
| `feedback` | from 2.0 design | No mastery flag |
| `reflections` | `id`, `user_id`, `plan_id`, `local_date`, `text` (20–1,000), `shared_porch_id` nullable | Unique `(plan_id, local_date)`. Sharing creates a `porch` row and links it; nothing else is shared. |
| `skill_evidence` | `id`, `user_id`, `skill_id`, `source` (`milestone_assessment`, `exercise`, `project`), `source_id`, `criteria_met`, `recorded_at` | The **proficiency** signal |
| `review_schedules` | from 2.0 design | Spaced review |
| `project_submissions` | `id`, `user_id`, `plan_id`, `template_id`, `milestone`, `content` JSONB, `status`, `published_porch_id` nullable | Private unless published |
| `roadmap_exports` | `id`, `plan_version_id`, `created_at`, `storage_path` | Cached PDFs in private storage |

### 3.1 Microlearning additions (Phase 01D design, not applied)

| Change | Notes |
|---|---|
| `learner_profiles.session_minutes` (12/24/45) | Replaces `daily_minutes` for new plans. `daily_minutes` stays for legacy plans, which keep their schedules. |
| `plan_versions.inputs` | Also records `lessons`, `assembly` and `roadmap` versions with the engine, template, skill graph, catalog and assessment versions |
| `lesson_completions` | `id`, `user_id`, `plan_id`, `plan_task_id`, `lesson_id`, `lesson_version`, `local_date`, `evidence` JSONB (checks, cards, exercise criteria; no answer keys), `client_event_id`, `completed_at`. Unique `(user_id, client_event_id)` | Completion is recomputed on the server from the evidence; duration is never evidence |
| `check_attempts` | `user_id`, `lesson_id`, `lesson_version`, `check_id`, `option_id`, `attempt`, `correct`, `created_at` | Optional; formative only, not proficiency |
| `review_schedules` | Due dates from completion date + lesson `review.offsets` in the learner's time zone | Missed reviews roll forward |
| `sync_events` | `user_id`, `client_event_id` unique, `kind`, `payload`, `received_at`, `applied` | Idempotent mobile sync ([15 §7](./15-mobile-and-microlearning-architecture.md#7-offline-and-progress-sync-mobile)) |

There is no mobile-specific database. All of this is owner-only under RLS and is blocked by the readiness gate.

### 3.2 Learning records (Phase 02A migration 0300)

[`supabase/migrations/20261221000300_learning_foundation.sql`](../../supabase/migrations/20261221000300_learning_foundation.sql) turns §3 and §3.1 into a concrete, versioned schema. It is applied to the **local disposable stack only**; staging and production are blocked by the readiness gate ([17](./17-phase-02a-database-readiness-report.md)). The rollback is [`supabase/rollback/20261221000300_learning_foundation.down.sql`](../../supabase/rollback/20261221000300_learning_foundation.down.sql).

| Table | Purpose | Learner can |
|---|---|---|
| `learner_profiles` | Onboarding answers (profession, level, objective, outcomes, session minutes, study days, time zone, consent) | read; insert and update listed columns |
| `placements` | The verified result of a placement check, with its versions | read |
| `learning_plans` | One active plan per learner (partial unique index); points to its current revision | read |
| `plan_revisions` | Append-only plan versions: inputs, pinned versions `{ engine, template, skillGraph, lessons, catalog, assessment }`, reason | read |
| `scheduled_sessions` | The session issued for a local date: required blocks and reviews (`requirements`, `reviews`), status `issued` / `completed` / `superseded` | read |
| `task_occurrences` | The tasks inside an issued session | read |
| `private.lesson_check_keys` | Correct options per lesson version and check; not exposed by the API | nothing |
| `lesson_attempts` | One per session; set by `start_session` | read |
| `knowledge_check_results` | Append-only; written only by `submit_knowledge_check`, which grades against the keys | read |
| `exercise_evidence` | Practice and recall evidence per block (`items_done`, note) | read; insert and update listed columns |
| `reflections` | One per session (20–1,000 characters) | read, insert, update text, delete |
| `study_time` | Active seconds reported by the client. **Never evidence of completion.** | read; insert |
| `completion_events` | Append-only; written only by `complete_session`. Unique per session and per `(user_id, client_event_id)` | read |
| `review_schedules` | Due reviews created on verified completion | read |
| `sync_events` | Idempotent mobile sync log, unique `(user_id, client_event_id)` | read; insert |

Rules the schema enforces:

- **Owner binding.** `user_id` is stamped from `auth.uid()` by a trigger, never taken from the request. Child rows use composite `(parent_id, user_id)` foreign keys, so a row can't point at another learner's parent.
- **History is preserved.** Revisions, check results and completion events are append-only (an update trigger refuses changes). Account deletion cascades.
- **Completion is verified, not claimed.** `complete_session(session_id, client_event_id)` takes no done flag, score or duration. It checks the issued session's requirements against the recorded check results, exercise evidence and reflection, then writes the completion event and review schedule in one transaction. Repeating the same `client_event_id` returns the first result.
- **Issuance is server-side.** Sessions, revisions and check keys are written only by the server issuer (approved; migration 0400, below); ordinary learner operations never use the service role.

### 3.3 Auth integration and the issuer (Phase 02B.1 migration 0400)

[`supabase/migrations/20261221000400_auth_integration.sql`](../../supabase/migrations/20261221000400_auth_integration.sql) (rollback in [`supabase/rollback/`](../../supabase/rollback/20261221000400_auth_integration.down.sql)), local stack only:

- `my_porch_posts()` and `my_comment_ids(table, source)`: return the caller's own IDs without exposing `user_id`;
- trigger `porch_comments_notify`: a comment on someone else's post creates their notification;
- `issue_plan(...)`: a new revision for the same track, or archives the old plan; supersedes sessions from `effective_from`, never completed history;
- `issue_session(...)`: idempotent per revision and date; only inside an active plan's current revision; stores answer keys and refuses a changed key without a lesson version bump;
- both functions are executable by `service_role` only, and `service_role` loses insert, update, delete and truncate on all 14 learning tables.

### 3.4 Mastery records (Phase 02B.2 Part B, migration 0700; local stack only, not on production)

Built as designed in [20 §14](./20-mastery-learning-design.md#14-data-model-migration-0700-design-local-stack-first), with the changes noted in [21 §1 B4](./21-phase-02b2-part-b-implementation-report.md). Additive, RLS on, owner-stamped, rollback in `supabase/rollback/20261227000700_mastery_progression.down.sql`:

| Object | Purpose | Learner can |
|---|---|---|
| `learner_profiles.learning_goal` | Optional goal, ≤ 200 characters | read, write own |
| `plan_revisions.client_event_id` | Repeat-safe plan saving | — |
| `scheduled_sessions.script` | The issued session's public script, stored and never changed | read own |
| `private.lesson_check_keys.purpose` | `practice` or `recall` keys | nothing |
| `recall_results` | Append-only recall answers with `counts` (false when the learner saw the question before), graded only by `submit_recall` | read own |
| `skill_mastery` | Append-only; unique per user, skill and source (`placement`, `demonstrated`, `reviewed`, `test_out`); written by `issue_plan` (placement, never safety) and `complete_session` (demonstrated) | read own |
| `journal_entries` | The four-part explanation, ≤ 8 KB, written only by `submit_explanation` while the session is open. Text, code and link evidence stay in `exercise_evidence`; attachments in 02B.3 | read own |
| `review_schedules` + `step`, `outcome`, `next_id`, `closed_session_id`, `closed_at` | The adaptive 1/3/7/14/30 ladder; `complete_session` closes a due review and opens the next step from the day the session was actually done | read own |
| `task_occurrences.original_date` (B6) | The date a task was first planned, kept when it moves to a later session | read own |
| `private.mentors` (B6) | Who may review; added by the owner in SQL | nothing (closed to every API role) |
| `mentor_review_requests` (B6) | A learner's request for a skill whose unseen questions ran out, with an optional note (≤ 1000); append-only; written only by `request_mentor_review` | read own |
| `mentor_review_decisions` (B6) | One decision per request (`demonstrated` / `not_yet`) with required feedback (1–2000) and the mentor's id; immutable except blanking `mentor_id` if the mentor's account is deleted; `demonstrated` adds `skill_mastery` source `reviewed` | read own |

Learners have no write grants on these tables; every write is a `SECURITY DEFINER` function (`search_path = ''`, identity from `auth.uid()`). Mastery is never removed. A missed review changes only review state (*refresh due*).

## 4. How the signals map

| Signal | Source tables | Never derived from |
|---|---|---|
| Completion | `plan_tasks.status`, `plan_milestones`, `project_submissions` | Assessment placement |
| Consistency | Adherence over `plan_tasks` (required only), active dates, existing `porch` dates for the current streak | Proficiency evidence |
| Proficiency | `skill_evidence` | Task completion, streaks, placement |

## 5. Existing tables

| Table | 3.0 change |
|---|---|
| `profile` | Stays the billing/subscription record. 0500 adds `username` (optional, unique, `^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$`) and `share_email` (default false), the only two columns a learner may change, on their own row. |
| `porch` | Optional nullable `plan_id`, `reflection_id` for shared reflections. Add `user_id` (UUID) alongside `email`, backfilled, before ownership moves away from email. |
| `porch-comments`, `comments` | Add `user_id` alongside `userInfo`; render `display_profiles` instead of email |
| `user_activity` | `weekly_goal` becomes a default for `weekly_days` in onboarding; table kept |
| `sources` | Imported into `resources` as `candidate`; the original table stays for the existing page until the Library ships |
| `notifications` | New `type`s: `task_reminder`, `milestone_due`, `plan_behind` (opt-in) |

**Hardening status (Phase 02A).** [`20261221000200_legacy_security_hardening.sql`](../../supabase/migrations/20261221000200_legacy_security_hardening.sql) adds `user_id` alongside email on `porch`, comments, `sources`, `notifications` and `user_activity`; replaces `likes text[]` (emails) with `porch_likes` and `source_likes`; enables RLS on every legacy table, with per-column grants that publish display fields only; and adds `private.backfill_legacy_owners()`, which links a row only when its email matches exactly one account. It is tested against an **inferred** baseline on the local stack; production is not changed until the inventory is reconciled ([17 §2–3](./17-phase-02a-database-readiness-report.md)).

**Public author names (Phase 02B.2, migration 0500, on production since 22 Dec).** [`20261222000500_public_identity.sql`](../../supabase/migrations/20261222000500_public_identity.sql) adds three read-only views, `porch_public`, `porch_comments_public` and `comments_public`. They publish each row's display fields plus `author_name` (the username; since migration 0600 nothing else, shown as "Community learner") and `author_email` (only when `share_email`). They run with owner rights to read `auth.users`; anon and authenticated may only `select`. The app reads the Porch and both comment lists only through them. Pre-flight: `docs/slavo-3.0/sql/release-02b-0500-preflight.sql`.

## 6. Row-level security

| Tables | anon | authenticated | service role |
|---|---|---|---|
| Catalog (published rows) | read | read | write |
| `assessment_item_keys` | — | — | read |
| `learner_profiles`, `assessments`, `skill_placements`, `learning_plans` and all plan tables, `exercise_attempts`, `feedback`, `reflections`, `skill_evidence`, `review_schedules`, `project_submissions`, `roadmap_exports` | — | **owner read** (`user_id = auth.uid()`); writes **only** via server functions/RPCs that check ownership | trusted finalization only |
| `assessment_responses` | — | owner read after submission | write (scoring) |
| `display_profiles` | read | owner write | — |

Composite owner foreign keys (as in the Challenge Engine) prevent child rows from pointing at another user's parent. All write RPCs use `WITH CHECK` ownership and per-user idempotency keys.

## 7. Retention and deletion

- Account deletion cascades every learner table. Since migration 0600 ([`20261223000600_stabilization.sql`](../../supabase/migrations/20261223000600_stabilization.sql), not yet on production):
  - `profile` goes with the account (`ON DELETE CASCADE`). An account with a live Stripe subscription is refused until it is cancelled in Stripe.
  - Billing references (Stripe customer and subscription ids, paid-until) are kept in `private.deleted_account_billing`, which is server-only.
  - Porch posts, comments and resources stay, unlinked, shown as "Community learner". The copies of the email in legacy columns (`porch.email`, like arrays, `userInfo`, `sources.email`, notification actor emails, `questions`, `snippet`) are cleared.
  - Private legacy rows matched only by email (activity, notifications, votes, tasks, learning times) are deleted.
  - Contact messages and the mailing list are separate records and are not touched ([19e §9](./19e-phase-02b2-final-stabilization-report.md#9-account-deletion)).
- Abandoned assessments older than 30 days are deleted.
- Plan versions are kept while the plan exists. Exports are deleted after 30 days and regenerated on demand.
- Free-text onboarding background can be cleared by the learner at any time without affecting the plan.

## 8. Migration and readiness rules

1. Clear the 2.0 readiness gate first: schema-only export, RLS/grant inventory, cross-user denial tests on disposable identities, and a documented backup and restore rehearsal.
2. Write migrations as **versioned, additive, reversible** files. Exercise them on a disposable Postgres and a local Supabase stack, as the Challenge Engine migrations were.
3. Port the Challenge Engine schema by **renaming and adapting**, recording the source LearningWar migration names and commit in the migration header.
4. Backfill `user_id` on `porch` and comments in a separate migration, verified before any code relies on it.
5. **Status (Phase 02A):** steps 2 and 4 are drafted and pass on a local stack (`yarn test:db`, `scripts/db/rehearse-local.sh`). The inventory, staging, the backup and restore rehearsal, and the production review are still open ([17 §10](./17-phase-02a-database-readiness-report.md#10-owner-actions-and-decisions)).
6. Until the gate clears, 3.0 can ship as a **session preview**: onboarding, assessment and plan generation run in memory, as Day 1 does today. Nothing is saved, and the UI says so.
