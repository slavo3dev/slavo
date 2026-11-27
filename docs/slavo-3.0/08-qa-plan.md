# 08 — QA Plan

## 1. Goals

1. Prove the core promise: **any learner, technical or not, gets a relevant, feasible, explainable plan and can complete a day of learning.**
2. Prove the hard rules: no irrelevant coding content for non-technical learners, separate progress signals, private by default, deterministic generation.
3. Protect what exists: blog content and URLs, Porch, payments, auth and user data.

## 2. Test layers

| Layer | Tool | Runs | Covers |
|---|---|---|---|
| Unit and property tests | Vitest (`yarn test`) | Every commit | Pure engines in `lib/learning/` |
| Catalog validation | Vitest + build script | Every commit | Graph acyclic, references valid, coverage |
| API contract tests | Vitest with mocked Supabase | Every commit | Validation, status codes, no user ID in requests |
| Database tests | Disposable Postgres + local Supabase stack | Before merging migrations | RLS, ownership, idempotency, transactions |
| End-to-end | Playwright (`yarn test:smoke`, extended) | Every PR (preview), nightly | Persona journeys |
| Accessibility | axe in Playwright + manual keyboard pass | Every PR + per release | WCAG 2.2 AA |
| Visual regression | Playwright screenshots | Every PR | Workspace consistency across professions |
| Content QA | Checklist + link checker | Per content release, weekly link check | Resources, lessons, items |

All engine tests run with **AI disabled**.

## 3. Unit and property tests

### Assessment engine

Automated in Phase 01B (`tests/unit/assessment.test.ts`, `assessment-routes.test.ts`, `tests/smoke/onboarding.spec.ts`; see [13 §7](./13-phase-01b-implementation-report.md#7-test-results)):

- [x] Selects between 6 and 9 items for every published track × profession × AI experience × technical experience × coding preference combination (7,200 selections).
- [x] **Coding gate:** zero `requires_coding` items on no-code tracks, for every coding preference, even with code items injected into the bank.
- [x] `want_to_learn_code` on an `optional` track gets at most one difficulty-1 code item (`technicalSlots`).
- [x] The same inputs and seed give the same items in the same order.
- [x] Pool borrowing follows track core → profession → universal; fewer than 6 eligible items means the assessment doesn't start.
- [x] The client payload never contains answer keys (unit, route and smoke tests, plus a scan of `.next/static`).
- [x] Placement rules from [03 §3.6](./03-onboarding-and-assessment-engine.md#36-scoring-and-placement); safety skills never `skip`.
- [x] Tampered submissions (duplicate, missing, unexpected, wrong option, client score, stale version) are rejected.
- [x] No output field or label contains "mastered" or percentages.
- [ ] Partial credit for `multi_choice` and `ordering`, prerequisite inference and the self-rating limit: not yet implemented (no such items; needs the skill graph).

### Curriculum engine

- [x] Generated plans are deterministic for the same inputs and versions.
- [x] Every hard prerequisite is scheduled before its dependent skill (or is placed `skip`/`review`).
- [x] Non-coding plans contain no `requires_coding` skills, exercises or resources; no-code substitutes are used where defined.
- [x] No learning day exceeds `daily_minutes`; no task is longer than a day; there are learning days only on `weekly_days`/`preferred_days`.
- [x] Each learning day has exactly one reflection task.
- [x] Each month ends with a milestone and a milestone assessment; the capstone is in the final weeks. (01C: the milestone check is self-assessed until persistence.)
- [ ] The fit rules in [04 §6](./04-curriculum-engine.md#6-fitting-the-plan-to-time) hold at 89%, 91%, 109%, 111%, 149% and 151% load.
- [ ] Spaced reviews land at +2/+7/+21/+60 days when inside the plan. (01C: scheduled at these offsets, but a review may wait up to 3 days for capacity; the test checks order and a ≥ 2-day gap only.)
- [x] Every skill in the plan has an explanation.
- [ ] Only `verified`, in-date resources are attached as verified.
- [ ] Durations of 3, 6, 9 and 12 months produce plans whose end date = start + duration − 1.
- [ ] Regenerating keeps completed tasks and their evidence unchanged.

### Microlearning (Phase 01D, `tests/unit/microlearning.test.ts`, `tests/unit/content.test.ts`)

- [x] 12/24/45 formats and their allocations; legacy minutes map to a session.
- [x] Legacy `dailyMinutes` plans match pinned Phase 01C fingerprints.
- [x] No study day's required work exceeds the session (or 45 minutes), across many schedules.
- [x] Split topics and projects conserve every required minute; prerequisites come first; safety topics stay in.
- [x] No-fit offers a longer session where one would fit.
- [x] Sessions assemble as Learn → Practice → Recall → Reflect; each lesson section plays once across a split lesson's parts.
- [x] Outlines are never playable or counted as learned; due reviews appear as recall.
- [x] Completion comes from activities, never from time; the answer is revealed only after two attempts.
- [x] "Today" follows the learner's time zone; rest, before-start and after-end states are honest.
- [x] The PDF's text matches the plan (milestones, sessions, versions, unsaved notice).
- [x] Every lesson validates; public shapes carry no answers; client components can't import the library.
- [ ] Every day uses most of its session (light days exist; see [16 §9](./16-phase-01d-implementation-report.md#9-known-limitations)).

### Scheduling (ported Challenge Engine rules)

- [ ] Port the LearningWar Challenge Engine's existing date, lifecycle and adherence tests, and keep them passing unchanged.
- [ ] Adherence counts required tasks only; future, optional and planned-rest tasks are excluded; no due tasks → unavailable (not 0%).
- [ ] Pause doesn't move dates.
- [ ] Reschedule stays within plan dates and keeps task identity.
- [ ] Repeating an event with the same idempotency key returns the original event; a different payload with the same key is rejected.
- [ ] Time-zone edges: plan in `Pacific/Auckland` and `America/Los_Angeles`; DST transitions; day boundaries.

### Catalog validation

Automated in Phase 01A (`tests/unit/catalog.test.ts`, `validateCatalog()` in `lib/learning/catalog`):

- [x] Unique academy, track and skill IDs and slugs; every track references a real academy, real professions and real prerequisite skills.
- [x] Availability is accurate: only AI From Zero is `preview` (Day 1, not saved), and nothing is `available`.
- [x] Coding consistency: non-coding tracks have no coding prerequisites; `required` tracks are not `non_technical`; Software Engineering is all `required`; Digital Careers is all `none`.
- [x] Durations are a subset of 3, 6, 9 and 12 months; every entry carries the current catalog version; there is no LearningWar or habit content.

Phase 01B added: cross-listing validation, future additions that can't collide with track slugs, unchanged published URLs, and assessment coverage (≥ 6 eligible items for every profession on both ready tracks).

Phase 01C closed these (`tests/unit/curriculum.test.ts`):

- [x] Skill graph is acyclic.
- [x] No hard path from a non-coding track's skills to a `requires_coding` skill.
- [x] Every referenced skill, lesson, exercise, project and resource exists. Resources are only lessons in this repository; there are no external links.
- [x] Every track with a ready assessment has ≥ 6 eligible items for every profession, with the coding gate both open and closed (Phase 01B).
- [x] Every published track's core fits within its 3-month duration at 30 min × 5 days, or the track documents its minimum duration. Both 01C tracks fit at 30 × 5; AI for Marketing at 30 × 3 needs more time or 6 months, and the engine says so.

## 4. API and database tests

- [x] Every mutation derives identity from the session; requests containing `user_id` or `email` are rejected or ignored (02B.1: `requireLearner` on every legacy route; local stack).
- [ ] User A can't read or write user B's profile, assessments, placements, plans, tasks, reflections, attempts, evidence, projects or exports (tested on disposable identities).
- [ ] Anonymous users can read only published catalog rows.
- [ ] `assessment_item_keys` aren't readable by `anon` or `authenticated`.
- [ ] Composite owner FKs reject cross-owner child rows.
- [ ] Attempt + feedback + progress writes are transactional.
- [x] Rate limits on assessment start, plan generation and PDF export (01C/01D, shared limiter).
- [ ] `/api/me/*` completion and sync routes are idempotent by `clientEventId` and recompute completion from evidence ([15 §4.2](./15-mobile-and-microlearning-architecture.md#42-version-1-for-saved-progress-contract-02a-built-in-02b2-part-b-local-stack-only)).
- [x] Migrations apply and roll back cleanly on disposable Postgres and local Supabase (local only; staging pending).
- [x] Backup and restore reproduce rows, RLS, policies and grants (`scripts/db/backup-restore-local.sh`, local only).
- [x] Cookie sessions: cross-site mutations refused, invalid or conflicting credentials never downgraded, sign-out isolated per browser (`yarn test:integration`, local only).
- [ ] Backfill of `user_id` on `porch` and comments matches every row where `email` maps to a user; unmapped rows are reported, not guessed.

### 4.1 Database security suite (Phase 02A)

`yarn test:db` ([`tests/db/security.test.ts`](../../tests/db/security.test.ts), 26 tests since 02B.1) runs against the **local disposable Supabase stack** by default, or a staging project with `SLAVO_DB_TARGET=staging` and its ref. It refuses the production URL and needs a fresh database (`supabase db reset`). It covers:

- anonymous access and the grants catalog;
- the legacy owner backfill (matched, unmatched and ambiguous emails);
- cross-account reads and writes on every learner and legacy table;
- likes, profiles, notifications and activity;
- check grading, evidence, verified completion, idempotency and review schedules;
- sync events, invalid and expired tokens;
- compatibility: what the current app does that hardening refuses.

- (02B.1) the issuer: service-role-only access, idempotency, the answer-key guard, dates outside the plan, supersede on a new revision; what the app does under the hardened schema.

[`scripts/db/rehearse-local.sh`](../../scripts/db/rehearse-local.sh) rehearses apply, roll back 0400 and 0300, re-apply, and re-test. [`scripts/db/backup-restore-local.sh`](../../scripts/db/backup-restore-local.sh) dumps a seeded local database, restores it into a fresh one and compares fingerprints.

- [x] Public reads fail loudly: a failed Porch or resources read stops the build or returns 503/500, never an empty page (`tests/unit/public-read.test.ts`, 02B.2).
- [x] Inventory reconciled; 0200–0400, rollback and backup/restore pass on a production-faithful local schema (Postgres 15). There is no staging, by owner decision ([19](./19-phase-02b2-implementation-report.md)).
- [x] Emergency lockdown rehearsed against production's current access, with everything the live site uses still working (`scripts/db/rehearse-lockdown-local.sh`).
- [x] Migration 0500 pre-flight (`docs/slavo-3.0/sql/release-02b-0500-preflight.sql`, read-only) rehearsed at production's post-0400 state: ready, then refuses once applied (`scripts/db/rehearse-release-local.sh`, local).
- [x] AI Mentor: request shape, model allow-list, safe logs (`tests/unit/ai-mentor.test.ts`); retry policy and the 50-second overall deadline on the real SDK with a fake `fetch` (`tests/unit/ai-mentor-deadline.test.ts`); `/mentor` signed out at 390 and 1440 px with no console errors (`tests/smoke/mentor.spec.ts`); signed in (`tests/integration/mentor-live.spec.ts`).
- [x] AI Learning Mentor overlay (B7): what reaches OpenAI for every lesson, strict parsing, shared settings and limits, no writes (`tests/unit/ai-learning-mentor.test.ts`); auth, CSRF, context isolation, the real payload read back from a local fake OpenAI, the shared rate limit, desktop, tablet and phone layouts, focus, loading, retry and progress preserved (`tests/integration/ai-mentor.spec.ts`, QA-13 to QA-20 in [22](./22-qa-beta-handoff.md)). The normal suites use the fake OpenAI (`scripts/test/fake-openai.mjs`); none reaches OpenAI.
- [x] AI Mentor through the app with a real OpenAI answer, opt-in only (`SLAVO_LIVE_OPENAI=1`, local stack, test learner; 2 passes on 22 Dec, [19d §5](./19d-phase-02b2-part-a-readiness-report.md#5-the-ai-mentor-through-the-app)).
- [x] Stripe webhook: signature, idempotency, out-of-order delivery, renewals and cancellations (`tests/unit/stripe-webhook.test.ts`); end to end in Stripe **test mode** with a test clock: checkout, renewal, duplicates, a bad signature, cancellation, a late `invoice.paid` (`tests/integration/stripe-test-mode.spec.ts`, opt-in `SLAVO_STRIPE_TEST=1`, refuses a live key).
- [x] Expiry job off unless `SUBSCRIPTION_EXPIRY_ENABLED=true`, and not scheduled (`tests/unit/stripe-webhook.test.ts`).
- [x] Migration 0600: username-only author views; account deletion refused while a subscription is live, then profile cascade, billing archive, community content unlinked, email copies removed (`yarn test:db`); pre-flight, apply, post-check, deletion, rollback and re-apply at production's state (`scripts/db/rehearse-release-local.sh`).
- [x] Server-rendered pages hydrate in other time zones and locales (`tests/smoke/hydration.spec.ts`; the local server runs in UTC like Vercel).
- [ ] Production acceptance ([19f](./19f-production-acceptance-checklist.md)).
- [ ] Production post-check passes after the deploy ([runbook R1.2](./sql/release-02b-runbook.md#release-from-here-coordinated-deploy-part-a-review-22-dec); results in 19d §8).
- [ ] Real OAuth, confirmation and recovery, Porch, Stripe and the AI Mentor verified on production right after the approved deploy (runbook R3.9, 14 checks).

### 4.2 Integration suite (Phase 02B.1)

`yarn test:integration` ([`tests/integration/auth.spec.ts`](../../tests/integration/auth.spec.ts), 10 tests) and `yarn test:smoke` run a production build against the **local stack** on port 3100 (`scripts/test/local-app.mjs`, which refuses a non-local stack). Run `supabase db reset` first. It covers two accounts in two browsers: cookie sign-in, the legacy session move, isolation of posts, comments, likes, notifications and activity, the direct REST API, CSRF, credential rejection, sign-out isolation, proxy refresh, recovery and sign-up links (single use) and callback errors. **Report database results only for the environment they ran on**; a local pass is not a staging or production pass.

### 4.3 Mastery-based progression (Phase 02B.2 Part B; [21 §5](./21-phase-02b2-part-b-implementation-report.md#5-test-results-local-stack-only))

Built and passing on the local stack. Files: `tests/unit/progression.test.ts`, `tests/db/security.test.ts` (migration 0700 block), `tests/integration/persistence.spec.ts`, `tests/integration/workspace.spec.ts`.

- [x] `composeDay` determinism over random synthetic records
- [x] Capacity: required minutes ≤ the session (12/24/45); recall ≤ its budget; overflow reviews roll forward and are counted, never dropped
- [x] Recall first; no previous-lesson recall in the first session; remediation before new work
- [x] No issued task with an unmet hard prerequisite; parallel branches keep moving
- [x] Safety skills never credited by placement; their reviews never deferred
- [x] Missed-day gaps (1, 7, 30 days) give a valid session with no backlog beyond the recall budget; time zones (Kiritimati, Los Angeles, DST)
- [x] Monotonic: completion and mastery never removed; a failed review changes review state only
- [x] Review ladder steps, graduation after 30 days, safety maintenance; next review counted from the day the session was done
- [x] Exhausted question pool → *Needs a mentor review*, no automatic retry
- [x] Database: only definer functions write recall, mastery, journal and review steps; revealed answers never count toward mastery; cross-account refused as not found; replays idempotent; concurrent answers and completions give one row; writes after completion refused; anon can't execute the new functions
- [x] Integration: two accounts; recall (wrong first answer, one-attempt replay), explanation, completion with a demonstrated skill, progress signals, skills, journal; the second learner gets 404 and an empty journal; a past date has no session; no answer fields in any browser response
- [x] Workspace at 390 and 1440 px (`/app/today`, `journey`, `review`, `progress`, `journal`, the saved player, the no-plan state): one `h1`, labelled controls, named buttons and links, no horizontal overflow
- [x] B6 journeys (`tests/integration/journey.spec.ts`, QA-1 to QA-6): browser onboarding and Save my plan; day one played and recorded; next-day recall; concurrent `today`, recall and completion; resume; a missed fortnight (history kept, schedule moves, behind shown, PDF); time zones (UTC+14, UTC−11); an exhausted pool through a mentor decision, with non-mentor, outsider and double-decision refusals
- [x] B6 unit: catch-up, buffer and after-end days, projection within budget and study days, determinism, deferred checks; every issued block id accepted by the routes
- [x] B6 database: catch-up issuing window, `original_date`, the full mentor flow (eligibility, concurrency, forged writes, pseudonym, append-only, own request refused)
- [x] Production build with persistence off
- [ ] Owner content review: safety lessons revised ([22a](./content-review/22a-safety-lesson-review.md)), flagged questions rewritten ([21a](./content-review/21a-recall-question-review.md)); approval and `reviewed` status pending
- [ ] Independent QA, 4–6 Jan, scenarios QA-1 to QA-12 in [22](./22-qa-beta-handoff.md), seeded accounts from `scripts/qa/seed-local.ts`
- [ ] Bearer-token (mobile) client gets the same `today` as the web client (the API supports it; no mobile client exists yet)

## 5. End-to-end persona journeys

Each journey runs on desktop and mobile viewports.

| ID | Persona | Journey | Must verify |
|---|---|---|---|
| E1 | Maya, marketer, `no_code`, 6 months, 24-minute sessions × 5 (01D) | Start free → onboarding → assessment → plan → activate → complete Today → reflect → share to Porch | 7 items, **no code**; plan has marketing projects; reflection private until shared; Porch shows display name, not email |
| E2 | Daniel, accountant, `open_to_low_code`, 3 months, 45×4 | Same, plus download PDF | No code items (track `none`); finance confidentiality module present; PDF matches plan; no email or free text in PDF |
| E3 | Ana, career changer, `want_to_learn_code`, 12 months, 90×6 | Same in Coding & Technology | Code items present; technical modules; capstone in final weeks |
| E4 | Sam, ops lead, Automate Your Workflow, `no_code` | Onboarding → plan → automation module | All 10 automation outcomes present at the no-code level; approval step in project template |
| E5 | Overcommitted learner: 3 months, 15×2, broad outcomes | Generate plan | Infeasible: offers extend, more time or narrower scope; doesn't cram |
| E6 | Returning learner | Change daily minutes after 3 weeks | New plan version from today; past tasks and evidence unchanged |
| E7 | Falling-behind learner | Skip required tasks for 2 weeks | Re-plan suggestion appears; nothing is auto-applied; adherence shown correctly |
| E8 | Guest (gate not cleared) | Full flow as session preview | "Not saved" notice; state clears on reload and account change (as Day 1 does today) |
| E9 | Help-me-choose | Answer 3 questions | Recommended track matches the rules table |

## 6. Regression: existing product

- [ ] All 146 blog posts build and keep their URLs; `/category/*` still resolves or redirects.
- [ ] Porch: post, like, edit, comment and notification still work; no email rendered.
- [ ] Dashboard streak values match the old calculation for the same Porch data before the switch to `/app`.
- [ ] Stripe: checkout (one-time and subscription), webhook updates, cancel at period end and subscription page all still work.
- [ ] Auth: email, GitHub, password reset.
- [ ] `/learn` and `/learn/ai-from-zero/day-1` still resolve (redirect or sample lesson).
- [ ] Sitemap includes new public routes and excludes `/app/*`.
- [ ] Existing smoke tests stay green.

### 6.1 Design system regression (Premium Monochrome)

Automated in `tests/unit/design-system.test.ts`; runs with `yarn test`:

- [x] No Tailwind default palette classes (`gray-*`, `slate-*`, `blue-*`, …) in app, components, pages, lib, context or styles.
- [x] Only token hex values; no old navy or royal-blue hex values.
- [x] No retired fonts (Space Grotesk, Oswald, Montserrat, Lobster, Quicksand, Coiny, Lato, Sono).
- [x] No gradients or `backdrop-blur`.
- [x] Every CSS `var(--…)` is defined.
- [x] `tailwind.config.js` and `styles/globals.css` tokens match.
- [x] Every text token is ≥ 4.5:1 on card and page; `glow` on primary, white on `accent` and `accent` on `tint` also pass.

Manual, per release that touches UI:

- [ ] Screenshot check of the main routes at desktop and mobile widths (home, about, programs, blog post, Porch, free resources, login, pricing, Day 1).
- [ ] Keyboard pass: visible functional-blue focus on every interactive element.
- [ ] No LearningWar branding anywhere on the site.

## 7. Content QA checklist (per lesson, item, project, resource)

- [ ] Has a skill ID, an observable outcome and a success criterion.
- [ ] Profession variant is realistic and reviewed by someone with that background, or marked *generic*.
- [ ] Uses synthetic data only; no real people's or companies' confidential data.
- [ ] AI and automation content includes verification and human approval where actions are external or irreversible.
- [ ] Assessment items: one defensible correct answer (or a documented partial-credit key) and feedback that teaches.
- [ ] The right option doesn't stand out: at most 10% longer than the longest wrong option, and not the longest (or shortest) in more than 4 of a lesson's 9 recall questions (enforced for AI From Zero by `tests/unit/content.test.ts`, Phase 02C).
- [ ] Exercises end in a deliverable, offer role examples for technical and non-technical work, and have their own four explain prompts.
- [ ] Non-coding content contains no code, unless it's marked optional and gated.
- [ ] Resources verified by a named curator, with date and re-check date; link works; cost labeled.
- [ ] Reading level suits the audience; jargon explained on first use.
- [ ] Accessible: alt text, captions or transcripts for video resources where available.

## 8. Acceptance criteria for the first end-to-end release

The release in [09 Phase 1](./09-delivery-plan.md) ships only when:

1. E1, E2, E4, E5, E8 and E9 pass on desktop and mobile.
2. Every unit, property and catalog test above for the released tracks passes, with AI disabled.
3. axe shows no serious or critical issues on `/start`, `/app/today`, `/app/plan`, `/app/calendar` and the lesson page.
4. All regression checks in §6 pass.
5. If persistence is enabled: all §4 checks pass, and the 2.0 readiness gate evidence (schema export, RLS inventory, denial tests, backup and restore rehearsal) is recorded. If not: the release is labeled a preview in the UI.
6. The content QA checklist is complete for every lesson, item, project and resource in the released tracks.

## 9. Release gates

| Gate | Evidence required |
|---|---|
| Design system (Phase 00) | §6.1 automated checks pass; screenshot review done |
| Persistence | 2.0 readiness gate cleared; §4 passing on the local stack (no staging, owner decision); 0700 pre-flight, migration and post-check on production with a backup ([runbook §0700](./sql/release-02b-runbook.md#migration-0700-part-b-not-approved-yet)); owner approval to turn on `LEARNING_PERSISTENCE_ENABLED` |
| Mastery gating at launch | The three AI From Zero safety lessons and their recall questions reviewed by the owner ([21 §6](./21-phase-02b2-part-b-implementation-report.md#6-content-readiness)) |
| New track goes `available` | Catalog validation passes; content QA complete; E-journey for that track passes |
| Paid track | Stripe flow regression passes; access check tested for subscribed, unsubscribed and expired users |
| AI personalization on | Works with AI off; consent flag respected; provider data handling reviewed |
