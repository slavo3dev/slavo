# Slavo.io 3.0 — Documentation

Status: **Phase 02B.2 Part A released (RC/3.0.0, 22 Dec) and stabilized: migration 0600 applied and the stabilization deployed on 23 Dec ([19e](./19e-phase-02b2-final-stabilization-report.md)); the owner's live acceptance (19f) is open. Part B (persistence and mastery-based progression, [20](./20-mastery-learning-design.md)): B1–B5 built and tested on the local stack on 26 Dec ([21](./21-phase-02b2-part-b-implementation-report.md)), in owner review; migration 0700, the deploy and production persistence each await approval.** Implemented so far: the design system ([10](./10-design-system.md)); the App Router foundation, UI primitives, academy catalog, return paths and security fixes ([12](./12-phase-01a-implementation-report.md)); `/start` onboarding and the placement assessment ([13](./13-phase-01b-implementation-report.md)); the curriculum engine and plan preview ([14](./14-phase-01c-implementation-report.md)); daily microlearning sessions, 18 preview lessons, the session player, the Today preview and the PDF roadmap ([16](./16-phase-01d-implementation-report.md)); and reviewed migrations, a database security suite, request identity and the v1 API contract, tested on a local disposable stack only ([17](./17-phase-02a-database-readiness-report.md)); cookie sessions, hardened learner routes, the narrow issuer and two-account integration tests, also local only ([18](./18-phase-02b1-implementation-report.md)). Phase 02B.2 Part A: production reconciled and released ([19](./19-phase-02b2-implementation-report.md), [19b](./19b-production-release-report.md), [19c](./19c-openai-sdk-upgrade-report.md), [19d](./19d-phase-02b2-part-a-readiness-report.md)), then stabilized ([19e](./19e-phase-02b2-final-stabilization-report.md)). Part B adds saved plans, recall-first sessions, mastery gating, the review ladder and the student workspace ([21](./21-phase-02b2-part-b-implementation-report.md)); on production, learning stays an unsaved preview until the owner approves persistence. Contributors and agents start with the root [`AGENTS.md`](../../AGENTS.md). Phase 02C (content and launch readiness, [23](./23-phase-02c-content-readiness-report.md)) built and tested on the local stack on 28 Dec, in owner review. Updated 2026-12-28.

Slavo.io 3.0 expands the product from an AI-and-coding learning community into a **personalized learning and professional development platform** for technical *and* non-technical professionals. Learners pick a goal; the platform assesses where they start and generates a personal 3-, 6-, 9- or 12-month curriculum.

## Documents

| # | Document | What it defines |
|---|---|---|
| 01 | [Product vision](./01-product-vision.md) | Who it's for, the four academies, the track catalog, principles, scope |
| 02 | [System architecture](./02-system-architecture.md) | Domains, the shared engines, Challenge Engine reuse, APIs, security |
| 03 | [Onboarding and assessment engine](./03-onboarding-and-assessment-engine.md) | Onboarding questions, the 6–9 question placement assessment, scoring |
| 04 | [Curriculum engine](./04-curriculum-engine.md) | Skill catalog, dependency graph, templates, plan generation, scheduling, PDF roadmap |
| 05 | [Workflow automation curriculum](./05-workflow-automation-curriculum.md) | What automation tracks teach, at no-code, low-code and code levels |
| 06 | [Data model](./06-data-model.md) | Proposed tables, ownership, privacy, migration rules |
| 07 | [Design and learning workspace](./07-design-and-learning-workspace.md) | Public-site themes, design system, the shared authenticated workspace |
| 08 | [QA plan](./08-qa-plan.md) | Test strategy, persona journeys, acceptance criteria, release gates |
| 09 | [Delivery plan](./09-delivery-plan.md) | Phase 00 foundations, then one end-to-end working slice |
| 10 | [Design system](./10-design-system.md) | Approved tokens (midnight blue + electric blue accent), typography, components, enforcement. **Implemented.** |
| 11 | [Implementation log](./11-implementation-log.md) | What was built Dec 15–17, verification, integration checklist, open items |
| 12 | [Phase 01A implementation report](./12-phase-01a-implementation-report.md) | App Router foundation, UI primitives, catalog and academy pages, return paths, security fixes, readiness blockers, test results, and the Phase 01B scope |
| 13 | [Phase 01B implementation report](./13-phase-01b-implementation-report.md) | Onboarding, help me choose, assessment engine and bank, assessment security, placement summary, catalog move, Free Resources privacy, remaining blockers, and the Phase 01C scope |
| 14 | [Phase 01C implementation report](./14-phase-01c-implementation-report.md) | Skill graph, templates, deterministic plan engine, signed placement handoff, plan preview, first written lessons, shared rate limits, AI Mentor, security status, and the next phase |
| 15 | [Mobile and microlearning architecture](./15-mobile-and-microlearning-architecture.md) | 12/24/45-minute sessions, the content model, API contracts for web and React Native, review scheduling, offline sync, cookie and bearer auth |
| 16 | [Phase 01D implementation report](./16-phase-01d-implementation-report.md) | Microlearning engine rules, content model and 18 lessons, session assembly, universal player, Today preview, PDF roadmap, security status, and the next phase |
| 17 | [Phase 02A database readiness report](./17-phase-02a-database-readiness-report.md) | Database findings, staging and local migrations, security test evidence, request identity, the v1 API contract, engine and content improvements, owner actions, and the Phase 02B scope |
| 18 | [Phase 02B.1 implementation report](./18-phase-02b1-implementation-report.md) | Cookie session architecture, identity rules, route migration, migration 0400 and the issuer, test evidence (local only), blockers, owner actions, and the Phase 02B.2 scope |
| 19 | [Phase 02B.2 readiness gate report](./19-phase-02b2-implementation-report.md) | Production inventory reconciliation, seven migration defects fixed, production security findings, the emergency lockdown, test evidence, the release plan and owner actions before persistence |
| 19b | [Phase 02B.2: what we did, 21–22 Dec](./19b-production-release-report.md) | The full account: production reconciliation, the release applied on production (0200–0400 and backfill), author names (0500), test results, the live-site state and next steps |
| 19c | [OpenAI SDK and model migration](./19c-openai-sdk-upgrade-report.md) | PR #185 review (automated, not merged), openai 7.81.0, `gpt-3.5-turbo` → `gpt-6-luna` with `OPENAI_MODEL`, limits, timeout, retries, safe logging, Node.js 24, tests and owner actions |
| 19e | [Phase 02B.2 Part A: final production stabilization](./19e-phase-02b2-final-stabilization-report.md) | Production evidence, order-safe Stripe webhook (test mode), expiry flag, `API_ROUTE_SECRET` audit and removal, incident assessment, account deletion and migration 0600, username-only names, date hydration fix, every remaining blocker |
| 19f | [Production acceptance checklist](./19f-production-acceptance-checklist.md) | The owner's live checks on www.slavo.io before Part A passes |
| 20 | [Mastery-based learning design](./20-mastery-learning-design.md) | Recall → Learn → Practice → Explain → Reflect → Review → Progress: the progression layer, four separate signals, mastery gating, the 1/3/7/14/30 review evaluation, the journal, migration 0700 design, the implementation and testing plan for Part B and 02B.3. **Approved 26 Dec (§0); B1–B5 built (differences in §18a).** |
| 21 | [Phase 02B.2 Part B implementation report](./21-phase-02b2-part-b-implementation-report.md) | Persistence (v1 routes), 144 recall questions, the progression layer, migration 0700, the student workspace, test results (local only), content readiness, limitations, the 0700 runbook, QA scenarios and owner actions; B6: catch-up, resume, adaptive schedule, mentor reviews, content fixes, release approvals A/B/C; B7: the AI Learning Mentor overlay |
| 22 | [QA beta handoff](./22-qa-beta-handoff.md) | QA environment (local stack), seeded synthetic accounts, scenarios QA-1 to QA-20 (QA-13 to QA-20: the AI Mentor overlay) with expected results, screenshots, known limitations, release status |
| 23 | [Phase 02C: educational content and launch readiness](./23-phase-02c-content-readiness-report.md) | Content audit of all 16 AI From Zero lessons, answer-length rebalancing (89 recall questions, 34 practice checks), measurable objectives, explain prompts, role examples, milestone and capstone criteria, content-upgrade rehearsal, test results, owner decisions |
| 21a | [Recall question review](./content-review/21a-recall-question-review.md) | **Private, contains answer keys.** All 144 AI From Zero recall questions with objectives, answers and explanations; the 18 flagged questions highlighted, for the owner's review |
| 22a | [Safety lesson review](./content-review/22a-safety-lesson-review.md) | **Private, quotes answer options.** B6 review of the three safety lessons and the owner questions (answered or carried into 23a §7) |
| 23a | [Educational content review](./content-review/23a-educational-content-review.md) | **Private, describes correct answers.** Phase 02C: every lesson's status, every changed question with its reason, milestone and capstone acceptance criteria, owner decisions, launch-readiness recommendation |
| 19d | [Phase 02B.2 Part A: readiness review and release preparation](./19d-phase-02b2-part-a-readiness-report.md) | Remaining blockers, production as found (DB migrated, live code old), 0500 pre-flight, OpenAI overall deadline, `/mentor` crash fix, compatibility review, coordinated release, post-check results to fill in |

## How 3.0 relates to earlier work

| Source | Status in 3.0 |
|---|---|
| [`../slavo-2.0/`](../slavo-2.0/) | Still valid for principles, security rules, the Supabase readiness gate and the learning contracts. 3.0 extends it; where they differ, 3.0 wins on **scope** and 2.0 wins on **safety rules**. |
| `lib/learning/` (contracts, Day 1, engine) | Kept and extended. Day 1 becomes the first lesson of the universal AI foundations module. |
| [`../FEATURES.md`](../FEATURES.md) | Describes the app as it is today. Unchanged. |
| [`../REDESIGN-BREAKDOWN.md`](../REDESIGN-BREAKDOWN.md) | Cleanup plan and audit. Its palette and fonts (§7–§8) are superseded by [10](./10-design-system.md); its information architecture is updated by [07](./07-design-and-learning-workspace.md). |
| [`../slavo-2.0/04-design-system.md`](../slavo-2.0/04-design-system.md) | **Superseded** by [10](./10-design-system.md). |
| LearningWar `docs/learningwar-3.0/02-challenge-engine-design.md` | A **separate product**. Slavo ports its architectural patterns and tested scheduling rules (lifecycle, occurrences, adherence, idempotent task events) with no runtime dependency. See [02 §4](./02-system-architecture.md#4-challenge-engine-reuse). |

## Non-negotiable constraints (from the 3.0 scope)

1. **One engine for everything.** No separate curriculum engines, dashboards, calendars or progress systems per academy. Academies and tracks are *data*, not code paths.
2. **Reuse what exists:** the learning contracts, Supabase authentication, and the Challenge Engine's scheduling functionality where appropriate.
3. **Preserve existing blog content and user data.** All migrations are additive.
4. **Non-technical learners never get irrelevant programming questions or tasks.**
5. **End-to-end first.** One working path from onboarding to a completed day of learning ships before the catalog grows.
6. **Separate products.** Slavo.io and LearningWar keep independent databases, authentication, deployments and identities. No LearningWar branding or personal-challenge content in Slavo.io.
7. **Premium Monochrome first.** The design system ships before any new learning feature ([10](./10-design-system.md)). No decorative per-academy colors.
8. **Incremental App Router migration** inside the existing modular monolith ([02 §1.1](./02-system-architecture.md#11-incremental-app-router-migration-approved)).
9. **Data preserved.** Existing users, content, subscriptions and community data are kept. The database readiness and security gate is mandatory.

## Decisions

D1 and D6 are **resolved** by the final amendment. The rest are open; the documents state a recommended default for each.

| # | Decision | Recommended default | Where |
|---|---|---|---|
| D1 | How to reuse the Challenge Engine | **Resolved:** port the patterns and tested rules into Slavo's own Supabase and code; no runtime dependency, no shared DB or auth | [02 §4](./02-system-architecture.md#4-challenge-engine-reuse) |
| D2 | Which tracks are in the first end-to-end release | AI From Zero + AI for Marketing | [09](./09-delivery-plan.md) |
| D3 | Where the 2.0 "Build & Launch" track lives | Software Engineering academy, reused as the capstone pattern for all academies | [01 §4](./01-product-vision.md#4-track-catalog) |
| D4 | Tracks for Digital Careers & Remote Life (none are listed in the scope) | Four proposed tracks: Remote Career Launch, Freelancing in Tech, Digital Entrepreneurship, Personal Branding | [01 §4](./01-product-vision.md#4-track-catalog) |
| D5 | AI provider for optional personalization text | Provider-independent interface; deterministic generation must work with AI switched off | [02 §6](./02-system-architecture.md#6-ai-usage) |
| D6 | The Supabase readiness gate from 2.0 still blocks all persistence | **Resolved: mandatory.** 3.0 ships as a session preview until it's cleared, as 2.0 did |
| D7 | Visual identity | **Resolved:** Premium Monochrome; all navy and royal-blue proposals superseded | [06 §8](./06-data-model.md#8-migration-and-readiness-rules) |
