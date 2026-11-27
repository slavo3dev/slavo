# 09 — Delivery Plan

The scope's rule: **prioritize an end-to-end working learning experience before expanding the full curriculum catalog.** So the plan builds one thin vertical slice through every engine first, then widens.

## Phase 00 — Foundations

The amendment's order is: **implement the Premium Monochrome design system before building new learning features.**

| Work | Done when | Status |
|---|---|---|
| Premium Monochrome design system ([10](./10-design-system.md)): tokens in `tailwind.config.js` and `globals.css`; Geist, DM Serif Display and Geist Mono through `next/font`; every page and component migrated off legacy palettes, navy hex values, retired fonts, gradients, blur and decorative animation | `tests/unit/design-system.test.ts` passes; typecheck, unit, lint, build and smoke green; screenshot review | ✅ **Done** (2026-12-16) |
| Remove LearningWar mentions from Slavo.io surfaces | Footer and pages carry Slavo.io identity only | ✅ Done |
| Founder photography and monochrome-compatible illustrations | Real photos on `/about` and the founder section; Programs illustrations replaced | ⏳ Needs assets from the owner |
| Shared primitives (`Button`, `Card`, `Badge`, `Dialog`, `EmptyState`, `Skeleton`) on the tokens | New pages use primitives | ✅ Done in 01A: 13 primitives in `components/ui/` |
| Fix the API authorization gaps in [`FEATURES.md` §23](../FEATURES.md#23-known-gaps-and-caveats) | Session-derived identity on all mutations | ◐ Code level done in 01A ([12 §6.1](./12-phase-01a-implementation-report.md#61-code-level-fixes)); database level (RLS and grants) blocked ([12 §6.2](./12-phase-01a-implementation-report.md#62-still-exposed-at-the-database-level-needs-access)) |
| Database readiness and security gate (mandatory) | Evidence recorded, or explicitly still blocked | ⛔ Explicitly blocked: needs a schema and policy export plus a staging project ([12 §6.3](./12-phase-01a-implementation-report.md#63-database-readiness-gate)) |
| Start the incremental App Router migration ([02 §1.1](./02-system-architecture.md#11-incremental-app-router-migration-approved)): add `app/` with the shared layout and fonts; first new route ships there | `app/` and `pages/` coexist; smoke tests cover both | ✅ Done in 01A (`/academies`, `/tracks/*`) |
| Record decisions ([README](./README.md#decisions)) | D1, D6, D7 resolved; D2–D5 recorded | ◐ Partly |

## Phase 01A — Application foundation and academy catalog ✅ (in review)

Delivered (see [12](./12-phase-01a-implementation-report.md)):
- the App Router foundation;
- the UI primitives;
- the typed catalog (4 academies, 22 tracks; only AI From Zero is a preview);
- `/academies`, `/academies/[academy]` and `/tracks/[track]`;
- safe `?next=` return paths;
- code-level security fixes and the Stripe renewal fix.

## Phase 01B — Personalized onboarding and assessment ✅ (in review)

Delivered (see [13](./13-phase-01b-implementation-report.md)):
- `/start` onboarding with `?track=` preselection, schedule estimates, and coding-conflict explanations;
- "help me choose" (a deterministic rules table that is honest about readiness);
- the assessment engine and a 33-question bank for AI From Zero and AI for Marketing;
- server-only scoring through App Router Route Handlers;
- the placement summary;
- separate assessment and curriculum readiness;
- AI for Software Engineers moved to AI Engineering & Automation and cross-listed;
- future role tracks documented;
- Free Resources privacy fix and AI Mentor rate limits.

All of it is a session preview; nothing is stored.

## Phase 01C — Curriculum engine and plan preview ✅ (in review)

Delivered (see [14](./14-phase-01c-implementation-report.md)):
- the skill graph (41 skills) with validation;
- versioned templates (AI From Zero 3 months; AI for Marketing 3/6/9/12);
- a pure, deterministic plan engine with capacity fit, no-fit options, spaced reviews and explanations;
- a time-zone field;
- a signed, time-limited placement handoff;
- the plan preview UI with regeneration;
- 7 written lessons (AI From Zero module one, AI for Marketing month one start);
- a shared Redis-compatible rate-limit store;
- the AI Mentor repositioning.

Still a session preview; nothing is stored.

**Next:** Phase 01D (done, below).

## Phase 01D — Microlearning engine and mobile-ready learning ✅ (in review)

Delivered (see [16](./16-phase-01d-implementation-report.md)):

- 12/24/45-minute sessions (Learn → Practice → Recall → Reflect) in onboarding and the engine, with legacy plans unchanged;
- a platform-independent content model;
- 18 lessons, all in preview: AI From Zero's whole 3-month path and AI for Marketing month one;
- deterministic session assembly and the universal player;
- server-marked knowledge checks;
- the session-only Today preview;
- the PDF roadmap;
- the mobile architecture ([15](./15-mobile-and-microlearning-architecture.md)) and the root `AGENTS.md`.

Still a session preview; nothing is stored. This completes the no-database items of Phase 1 below.

**Next:** Phase 2 once the database gate passes ([16 §13](./16-phase-01d-implementation-report.md#13-exact-next-phase-phase-2--database-gate-cookie-sessions-and-saved-progress)).

## Phase 02A — Database readiness and mobile backend foundation ✅ (in review)

Delivered (see [17](./17-phase-02a-database-readiness-report.md)):

- a database audit from the code and the earlier inventory, and a read-only inventory v2 for the owner to run;
- reviewed, additive, reversible migrations for the **local stack and staging only**: legacy baseline (staging/local), legacy hardening with an owner backfill, and the learning-record foundation; rollback files;
- a 19-test database security suite and a rollback rehearsal, passed on the local disposable stack (not staging);
- the request-identity module (bearer first, no fallback, conflict rejection, origin check) and the v1 API contract;
- engine `engine.2026-12-21.1` (section-aligned splits, light-day fill, waiting projects), the two-week value-log project, labelled fictional and hypothetical examples, and a tagged, more accessible PDF.

Nothing is stored in production; the gate stays blocked until the inventory, staging and restore rehearsal are done.

## Phase 02B.1 — Authentication, database security and mobile-ready backend integration ✅ (in review)

Delivered (see [18](./18-phase-02b1-implementation-report.md)):

- `@supabase/ssr` cookie sessions with PKCE, `/auth/callback`, `/auth/confirm`, origin-checked sign-out, proxy refresh and a one-time move of existing sessions;
- `requireLearner` (bearer first, no fallback, conflicts rejected, CSRF) on every learner route, with learner-scoped clients; public column lists; likes as rows; the contact route fixed;
- migration 0400: viewer functions, the comment-notification trigger, the narrow issuer (`issue_plan`, `issue_session`) and no direct service-role writes on learning tables;
- 10 two-account integration tests, 26 database tests, a backup and restore rehearsal, all on the local stack only;
- the plan explains when the optional value log is left out; 24-minute sessions are recommended.

Blocked: the production inventory and staging. The code and migrations 0200–0400 must ship together.

## Phase 02B.2 — Persistent learning engine ⛔ (Part A: released; production acceptance open)

Part A ([19](./19-phase-02b2-implementation-report.md), [19b](./19b-production-release-report.md), [19d](./19d-phase-02b2-part-a-readiness-report.md)):
- the production inventory was reconciled, finding seven migration defects, now fixed;
- 0200–0400 were validated on a production-faithful Postgres 15 local schema, with no staging by owner decision;
- the `like_count` regression now fails loudly;
- the owner applied 0200–0400, the backfill and 0500 (author names) on production;
- the AI Mentor moved to openai 7 and `gpt-6-luna` ([19c](./19c-openai-sdk-upgrade-report.md)), with a 50-second overall deadline;
- `/mentor` no longer crashes.

**Released 22 Dec** as `RC/3.0.0` (#186). **Final stabilization, 23 Dec** ([19e](./19e-phase-02b2-final-stabilization-report.md)):
- an order-safe Stripe webhook, verified in Stripe test mode;
- the expiry job behind an explicit flag;
- migration 0600 (username-only author names, account deletion with a billing archive), not yet on production;
- the `API_ROUTE_SECRET` audit and removal plan;
- the date hydration fix;
- the production acceptance checklist ([19f](./19f-production-acceptance-checklist.md)).

Migration 0600 was applied and the stabilization deployed on 23 Dec. Part B (persistence and mastery-based progression, below) is built on the local stack ([21](./21-phase-02b2-part-b-implementation-report.md)).

**Next:** the owner works through [runbook S1–S8](./sql/release-02b-runbook.md#stabilization-23-dec-what-is-left-on-production) and 19f. Part A then passes, and Part B needs the owner's approval.

### Phase 02B.2 Part B — Persistence and mastery-based progression (B1–B5 built 26 Dec, local stack; in review)

Design and plan: [20](./20-mastery-learning-design.md). Launch scope, AI From Zero only, behind `LEARNING_PERSISTENCE_ENABLED` (off until you approve):

| Step | Work |
|---|---|
| B0 ✅ | Part A accepted (19f); design 20 approved |
| B1 ✅ | v1 persistence routes (plan, today, checks, evidence, reflection, complete) |
| B2 ✅ | Content: 144 recall questions (9 per lesson, all 16 lessons), explanation prompts, practical work (preview, then owner review) |
| B3 ✅ | Progression layer: recall first, recall budget, first-lesson exemption, 1/3/7/14/30 ladder |
| B4 ✅ | Migration 0700 (recall, mastery, journal, review steps), local stack and rehearsals |
| B5 ✅ | Student workspace (`/app/today`, `journey`, `review`, `progress`, `journal`), saved player, Save this plan |
| B6 ✅ | Catch-up, resume and the adaptive schedule; initial roadmap vs adaptive schedule in UI and PDF; mentor reviews; gating only on reviewed lessons; safety lessons and 30 recall questions revised; QA environment, seeded accounts, journey tests; QA handoff ([22](./22-qa-beta-handoff.md)); release approvals A/B/C. 6-month 12-minute AI From Zero deferred |
| QA | 3 Jan freeze and handoff; 4–6 Jan QA; 7 Jan conditional launch with approvals A, B, C |

Gating ([20 §0](./20-mastery-learning-design.md#0-owner-decisions-26-dec), changed in B6): hard only for reviewed lessons; guided, clearly labelled, for lessons still in `preview`, safety lessons included. Migration 0700 and production persistence each need explicit approval.

Dates (owner, 26 Dec):

| Date | Milestone |
|---|---|
| 3 Jan | QA-ready beta and feature freeze (owner content review of the 144 recall questions and the three safety lessons) |
| 4–6 Jan | Independent QA and bug fixes ([21 §9](./21-phase-02b2-part-b-implementation-report.md#9-owner-actions)) |
| 7 Jan | Conditional production launch: 0700, deploy and persistence, each with owner approval |

### Phase 02C — Educational content and launch readiness ✅ (in review, 28 Dec)

Content audit of AI From Zero: assessments rebalanced so answers can't be guessed by length, measurable objectives, lesson-specific explain prompts, role examples, milestone and capstone acceptance criteria, content-upgrade rehearsal (local). All lessons stay `preview` pending owner approval ([23](./23-phase-02c-content-readiness-report.md), private [23a](./content-review/23a-educational-content-review.md)).

### Phase 02B.3 — After launch (approved scope)

Attachments, human evidence reviews, test-out, catch-up sessions, profession-specific goal hints, the `learning_events` view, the methodology for AI for Marketing. Then gamification design (goal-based XP and milestone achievements).

## Phase 1 — End-to-end slice (session preview)

**Tracks:** AI From Zero (universal foundation, exists) + **AI for Marketing** (proves profession-specific branching with no code). This is decision D2.

| Work | Notes |
|---|---|
| Catalog v1 as typed data: 4 academies, all tracks listed with real availability, ~40 skills, the graph for the two tracks | Other tracks shown as *Coming soon* |
| Onboarding (`/start`) | All fields in [03 §2.2](./03-onboarding-and-assessment-engine.md#22-fields) |
| Assessment engine + bank: ~30 items (universal, marketing, AI From Zero, marketing core) | Coding gate implemented and tested even though neither track uses code |
| Curriculum engine: selection, graph, placement, fit, months/weeks/days, reflection, explanations | Durations 3/6/9/12 |
| Scheduling: port Challenge Engine pure helpers (occurrences, lifecycle, adherence) with their tests | In memory for now |
| Workspace: `/app/today`, `/app/plan`, lesson page (Day 1 template), reflection | One complete working day |
| Content: AI From Zero Days 1–9 (from 2.0) + month 1 of AI for Marketing, fully written | Later months shown as outlines |
| PDF roadmap | From the in-memory plan |
| Tests: §3 unit, property and catalog tests; E1, E5, E8, E9 | |

**Ships as:** a preview, clearly labeled "Your plan isn't saved yet" until the gate clears. This is the same honest pattern as the current Day 1.

## Phase 2 — Persistence and the single calendar

| Work | Notes |
|---|---|
| Additive migrations from [06](./06-data-model.md): learner tables, ported Challenge Engine tables, `display_profiles`, `user_id` backfills | Only after the gate clears |
| Server APIs from [02 §5](./02-system-architecture.md#5-request-flow-target) | Idempotent, session-derived identity |
| `/app/calendar` and `/app/progress` replace the dashboard grid; Porch posts appear in the calendar | One calendar, one progress system |
| Reflection → Porch sharing with display names | |
| Plan versions, re-planning, milestone assessments, spaced reviews | |
| Tests: §4 database tests; E2, E6, E7; regression §6 | |

## Phase 3 — Widen AI for Everyone

Add one profession track at a time, each passing its release gate ([08 §9](./08-qa-plan.md#9-release-gates)):

1. AI for Productivity (broadest audience; mostly universal skills)
2. AI for Finance and Accounting
3. AI for Sales
4. AI for Project Management
5. AI for Human Resources
6. AI for Business Owners
7. AI for Content Creators
8. AI for Data Analysis (first `optional` coding track; exercises the gate)
9. Marketing Technology (MarTech)

Each new track mostly reuses universal skills and adds its profession skills, item pool, lesson variants and projects.

## Phase 4 — Automation and engineering

1. Automate Your Workflow ([05](./05-workflow-automation-curriculum.md)), no-code level first, then low-code.
2. No-Code and Low-Code Automation.
3. AI Automation & Agents (code level).
4. Coding & Technology and Build & Launch (Software Engineering academy), reusing blog content as verified resources.

## Phase 5 — Digital Careers & Remote Life

After decision D4: Remote Career Launch, Freelancing in Tech, Digital Entrepreneurship and Personal Branding (linked to mentorship), built mostly from existing blog content.

## Phase 6 — Optional AI personalization and monetization

- AI rewording of objectives and examples behind consent (decision D5), never required for a working plan.
- Paid tracks and premium mentorship via existing Stripe, after validating demand. Gate it with the paid-track release check.

## Dependencies at a glance

```
Phase 00 ──► Phase 1 (preview) ──► Phase 2 (persistence; needs readiness gate) ──► Phase 3 ──► Phase 4 ──► Phase 5
                                                                                     └──────────► Phase 6 (any time after Phase 2)
```
