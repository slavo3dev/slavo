# AGENTS.md: working on Slavo.io

Read this before changing code or content. Details live in [`docs/slavo-3.0/`](docs/slavo-3.0/README.md); this file holds the rules that apply to every change.

## 1. Product direction

- Slavo.io is a personalized learning and professional development platform for technical and non-technical professionals. It teaches modern technology, AI, automation and digital careers ([01](docs/slavo-3.0/01-product-vision.md)).
- The learning method is **daily microlearning**. One session per study day: 12 minutes (Daily Focus), 24 (Skill Builder) or 45 (Deep Learning), each following **Learn → Practice → Recall → Reflect**.
- Plans are **deterministic and explainable**:
  - the same inputs and versions always give the same plan;
  - every skill says why it's included;
  - safety, confidentiality and verification topics are always in.
- **Be honest about readiness.**
  - An outline is never presented as a lesson.
  - A preview is labelled unsaved.
  - Elapsed time is never proof of learning or completion.
- Slavo.io is **independent of LearningWar**: no LearningWar branding, habit-challenge content or shared data.
- **No AI-generated curriculum at runtime and no paid AI for planning.** The only runtime AI is the AI Mentor: `/mentor` (`pages/api/answerByAi.ts`) and its workspace overlay (`/api/v1/me/ai-mentor/*`). All lesson content is written, reviewed and versioned in this repository.
- **AI Mentor provider settings live in `lib/ai/mentor.server.ts`**: the model (`OPENAI_MODEL`, default `gpt-6-luna`, checked against `SUPPORTED_MODELS`), the output cap, reasoning effort, per-attempt timeout, retries and the 50-second overall deadline that also bounds retry waits (`OVERALL_DEADLINE_MS`, inside the route's 60-second `maxDuration`). Add a model only after checking its Chat Completions parameters. Log failures as error class and status only, never the question, answer, key or provider message ([19c](docs/slavo-3.0/19c-openai-sdk-upgrade-report.md)). Both mentor routes share one per-learner budget (`lib/ai/mentorLimits.server.ts`); the overlay calls OpenAI through `mentorCompletion`.

## 2. Architecture boundaries

- **Node.js 24** everywhere: `engines` in `package.json` (Vercel follows it) and `.nvmrc` for local development.
- **One Next.js app** (Pages and App Router side by side), with its own Supabase, Stripe and Vercel ([02](docs/slavo-3.0/02-system-architecture.md)). Don't restructure it into a monorepo.
- **Pure domain code in `lib/learning/`**: no React, Next.js or React Native imports. It is shared by the web app now and a future mobile app.

  | Area | Path |
  |---|---|
  | Catalog | `catalog/` |
  | Onboarding | `onboarding/` |
  | Assessment | `assessment/` |
  | Curriculum engine | `curriculum/` |
  | Lesson content model and library | `content/` |
  | Session formats, assembly and player scripts | `microlearning/` |
  | Mastery-based progression (`composeDay`, skill states, review ladder) | `progression/` |
  | PDF roadmap | `roadmap/` |
- **Server-only code** is marked `import "server-only"` or named `*.server.ts`:
  - assessment banks and keys;
  - handoff signing;
  - the plan, session and roadmap services;
  - the recall question bank (`content/recall`) and the persistence services (`persistence/*.server.ts`).
- **Client components** (`"use client"`) never import:
  - the lesson library (`content/lessons`, `content/library/*`);
  - the engine;
  - assembly and progression;
  - the recall bank or persistence code;
  - the roadmap;
  - any `*.server.ts` module.

  They receive public scripts from the server. A unit test enforces this.
- **Route Handlers** in `app/api/*` follow the same pattern:
  - `readGuardedJson` (rate limit, JSON content type, size limit);
  - strict parsing with exact keys;
  - `no-store` responses;
  - no logging of learner data.
- **Request identity and API v1.**
  - `/api/v1/me/*` routes get the learner from `resolveRequestIdentity` (`lib/auth/requestIdentity.ts`): bearer token first, never a cookie fallback when a supplied bearer token is invalid, conflicting credentials rejected, and an origin check on cookie mutations.
  - They use `supabaseAsLearner` (`lib/auth/requestIdentity.server.ts`), so RLS enforces ownership. Never use the service role for ordinary learner operations.
  - Request and response shapes live in `lib/learning/api/contracts.ts`. Change it additively; a breaking change needs a new version.
- **Sessions and learner routes** ([18](docs/slavo-3.0/18-phase-02b1-implementation-report.md)).
  - The web session is the `@supabase/ssr` cookie `sb-slavo-auth`. Sign-in links finish on the server: `/auth/callback` and `/auth/confirm`. Sign-out is `POST /auth/signout`, which is origin-checked. Only `proxy.ts` refreshes sessions; API routes never do.
  - Every Pages Router learner route calls `requireLearner(req, res)` (`lib/auth/server.ts`) and writes with the client it returns. Public reads use `supabasePublic` and the public column lists (`PORCH_PUBLIC_COLUMNS`, `SOURCE_PUBLIC_COLUMNS`); Porch posts and comments are read through the author views of migration 0500 (`PORCH_PUBLIC_VIEW`, `COMMENT_PUBLIC_VIEWS`). Never select emails, `user_id` or like lists for a browser; an author's email reaches the browser only through those views, when the author chose to share it.
  - **The issuer** (`lib/learning/persistence/issuer.server.ts`) is the only code that may use the service role for learning records. It may only call `issue_plan` and `issue_session`. Nothing else gets learning-table writes.
  - The route code requires migrations 0200–0400. Code and migrations ship together, never one without the other.
  - The `/api/v1/me/*` learning routes sit behind `LEARNING_PERSISTENCE_ENABLED` (exactly `"true"`; set only by `scripts/test/local-app.mjs`). They need migration 0700 before the flag is turned on; production has neither until the owner approves each. The release is three separate approvals: A migration, B deploy, C flag ([runbook §0700](docs/slavo-3.0/sql/release-02b-runbook.md#migration-0700-part-b-not-approved-yet), [21](docs/slavo-3.0/21-phase-02b2-part-b-implementation-report.md), [22](docs/slavo-3.0/22-qa-beta-handoff.md)).
  - **Mentor reviews** (`/api/v1/mentor/*`, `/app/mentor`, `persistence/mentor.server.ts`): only accounts in `private.mentors` (added by the owner in SQL; closed to every API role) see the queue or decide; everyone else gets 404. The queue shows a username or pseudonym, never an email, and never questions, options or answer keys. One decision per request, never on one's own request; requests and decisions are append-only audit records.
  - **AI Learning Mentor overlay** (`components/Learning/mentor/AiMentor.tsx`, `lib/ai/learningMentor.server.ts`, [21 B7](docs/slavo-3.0/21-phase-02b2-part-b-implementation-report.md#b7-ai-learning-mentor-overlay-28-dec)):
    - The lesson context is resolved on the server from a session the learner owns. OpenAI gets only the lesson's teaching text (`lessonReference`): never checks, options, feedback, explanations, recall questions, flashcards, journal, evidence, reflections, goals, emails, ids, other learners' data or mentor-review data. A unit test checks every library lesson.
    - The routes never write, so an answer can't change progress or mastery.
    - The conversation is never stored, and stays bounded (12 messages).
    - The overlay is absent from `/app/mentor`; `/mentor` stays the full-page AI Mentor.
  - Public reads never turn a failed query into an empty page: static and server-rendered pages call `failPublicRead` (`lib/supabase/publicRead.ts`), and APIs answer 503 `SCHEMA_NOT_READY` or 500 ([19](docs/slavo-3.0/19-phase-02b2-implementation-report.md)).
- **One curriculum engine.** Web and mobile call the same server APIs ([15](docs/slavo-3.0/15-mobile-and-microlearning-architecture.md)). Never add a second engine or a mobile-specific database. The progression layer composes saved sessions *over* the engine's roadmap; it is not a second engine.

## 3. Design tokens

Use the tokens in `tailwind.config.js` and the primitives in `components/ui/`, never raw hex values ([10](docs/slavo-3.0/10-design-system.md)).

- **Colours:**
  - `primary` (midnight `#0F1E3D`);
  - `accent` (electric blue `#2563EB`, used sparingly);
  - `page` (cool white `#F7F9FC`);
  - `secondary`, `muted`, `border`, `subtle`, `tint`, `danger`, `success`.
- **Fonts:** Geist (UI), DM Serif Display (`font-serif` headings), Geist Mono.
- **Not allowed:** gradients, blur, decorative animation, or legacy palettes.
- **Layout:** mobile first. Check every new screen at 390 px and 1440 px with no horizontal overflow.
- **Accessibility:**
  - one `h1` per page;
  - labelled controls;
  - named buttons and links;
  - visible focus;
  - focus moves to the new heading on step changes.

## 4. Security requirements

- **Secrets stay server-only:**
  - `SUPABASE_SERVICE_ROLE_KEY`;
  - Stripe, OpenAI, Mailchimp and Resend keys, and `OPENAI_MODEL`;
  - `ASSESSMENT_HANDOFF_SECRET`;
  - `RATE_LIMIT_REDIS_REST_*`.

  Never print or commit `.env` values. No `NEXT_PUBLIC_` prefix on any of them.
- **Identity** comes from the verified session, never from a request body.
- **Placements** reach plan, session and roadmap routes only as the server-signed, 2-hour handoff token. Client-sent scores are never trusted.
- **Knowledge-check answers, option feedback and explanations stay on the server.** Clients use `POST /api/lessons/check` (preview) or the v1 `checks` and `recall` routes (saved).
- **Mastery is decided in the database** (`complete_session`, migration 0700): 2 of 3 first-try mastery questions that count, plus a saved explanation. A question the learner has seen before never counts. Recall, mastery and journal rows are written only by definer functions; learners have `select` only. A mentor's "demonstrated" decision (`decide_mentor_review`) is the only other way to mastery (source `reviewed`). Completion and mastery history is never deleted or rewritten.
- **The database readiness gate is mandatory** ([14 §10](docs/slavo-3.0/14-phase-01c-implementation-report.md#10-security-status)). Until it passes:
  - no persistent placements, plans, sessions, progress, reflections or journals;
  - no production migrations;
  - nothing that reads private production rows.
- **Database changes** are files in `supabase/migrations/`, each with a rollback in `supabase/rollback/`:
  - additive and reversible; RLS on, explicit column grants, owner-stamped `user_id`;
  - completion, scores and check results are decided in the database or on the server, never from client flags;
  - apply only to the local stack (`supabase start` in this repo, project `slavo-local`). The owner decided there's no staging project. `20261221000100_legacy_baseline.sql` reproduces production's schema (reconciled with the owner's inventory, report 19) and is never run against production;
  - the local stack runs Postgres 15, like production. Production has no CLI migration history, so approved production changes are applied in the SQL editor, after a backup, with the rollbacks ready;
  - a production change that can't wait for a release goes in `docs/slavo-3.0/sql/` with an undo file and a local rehearsal script (see `emergency-lockdown-1.sql` and `scripts/db/rehearse-lockdown-local.sh`);
  - run `yarn test:db` on a fresh database and `scripts/db/rehearse-local.sh` after a schema change. Say which environment the results come from; a local pass is not a staging pass ([17](docs/slavo-3.0/17-phase-02a-database-readiness-report.md)).
- **The subscription expiry job stays off** until Stripe renewal handling (`invoice.paid`) and existing subscription dates are verified on production. It does nothing unless `SUBSCRIPTION_EXPIRY_ENABLED=true`, and nothing schedules it; turning it on needs the owner's approval.
- **No production deployment** and no commit or push unless the owner asks.

## 5. Web and mobile content-sharing rules

- **One content model:** `lib/learning/content/model.ts` (`LessonContent`). Lessons are plain data: text, worked examples, code (technical lessons only), callouts, exercises, knowledge checks, flashcards, reflection, summary and completion criteria.
- **Clients render public shapes only:**
  - `toPublicLesson` and `PlayerScript` (`lib/learning/microlearning/player.ts`);
  - no client-specific fields in content;
  - no HTML or Markdown in lesson strings.
- **Completion rules** (`blockStatus`, `stepDone`) are shared pure functions, so web and mobile agree on what "done" means. They cover the `recall_check` and `explanation` blocks too.
- **Gating:** a lesson hard-gates its dependants only when it is `reviewed`; preview lessons, safety lessons included, are guided ("Recommended after…"). Never hard-gate on unvalidated assessments. Safety skills are still always in the plan, never placement-credited, and their reviews are never deferred. Locked lessons are never issued, and the API refuses blocks a session didn't issue.
- **No external links** in lessons until a curator approves resources (the validator rejects URLs).
- **No invented facts:** no invented studies, statistics, laws, products, prices or real people. Use invented names and companies.
- **Label illustrations.** A block with an invented scenario or figure carries `illustration: "fictional"` or `"hypothetical"`; the validator rejects an unlabelled percentage, time saving or multiplier.

## 6. Curriculum and lesson versioning

Every plan records `{ engine, template, skillGraph, lessons, catalog, assessment }`.

| Changing… | Bump |
|---|---|
| Engine scheduling behaviour | `ENGINE_VERSION` (`lib/learning/curriculum/engine.ts`; currently `engine.2026-12-21.2`) |
| A template | its `version` (`templates.ts`) |
| The skill graph (minutes, prerequisites, resources) | `SKILL_GRAPH_VERSION` |
| A lesson's text or checks | that lesson's `version`, and `LESSONS_VERSION` (currently `lessons.2026-12-28.1`) |
| Session assembly | `ASSEMBLY_VERSION` (currently `assembly.2026-12-27.1`) |
| Saved-session composition, mastery or review-ladder rules | `PROGRESSION_VERSION` (`lib/learning/progression/compose.ts`; currently `progression.2026-12-28.1`). Catch-up, resume and the projected schedule (`progression/schedule.ts`) are pure and simulate `composeDay`; they never change completed history |
| A lesson's recall questions | that lesson's `version` and `LESSONS_VERSION`; regenerate the private review document with `node_modules/.bin/jiti scripts/content/recall-review.ts` |
| The PDF | `ROADMAP_VERSION` (currently `roadmap.2026-12-28.1`; a saved plan's PDF shows the adaptive schedule, then the initial roadmap) |
| The catalog | `CATALOG_VERSION` |
| The content model | `CONTENT_MODEL_VERSION` (`content/model.ts`) |
| The v1 API shapes | additive only; otherwise a new `API_VERSION` |

- A lesson's learn and practice section minutes must equal its skill's `minutes.learn` and `minutes.practice`; `validateLesson` enforces this.
- Every new or changed lesson is `status: "preview"` until the content owner reviews it.
- Assessment balance (Phase 02C, [23a](docs/slavo-3.0/content-review/23a-educational-content-review.md)): in AI From Zero, a question's right option is never more than 10% longer than its longest wrong option, and in each lesson it is the longest, or the shortest, in at most 4 of the 9 recall questions. Shorten the right option and make wrong options specific, believable mistakes; `tests/unit/content.test.ts` enforces it. Never change a question's id or answer letter to rebalance it: "seen before" is matched by id, and stored answer keys by lesson version.
- Every AI From Zero lesson has its own four `explain` prompts (what, how, problem, learned; `minLength: 20`), tied to its exercise.
- Milestone, project and capstone wording may change with a template `version` bump, but never their ids, minutes or skills: those feed the pinned legacy schedules. Saved plans keep the wording they were saved with.
- Legacy minutes-per-day plans (Phases 01B–01C) must keep their exact schedules. `tests/unit/fixtures/legacy-plan-fingerprints.json` pins them. Don't regenerate the fixture to make a test pass.
- When persistence arrives, regenerating a plan must keep completed learning history unchanged ([15 §6](docs/slavo-3.0/15-mobile-and-microlearning-architecture.md)).

## 7. Required testing

Run all of these before handing work back, and report the real results:

```bash
yarn typecheck
yarn lint          # 0 errors; don't add warnings
yarn test          # Vitest unit tests
yarn build         # then: git checkout public/sitemap-0.xml (postbuild rewrites it). Fails by design while
                   # the .env database lacks migrations 0200–0400; the smoke run's local-stack build covers it then
yarn test:smoke    # Playwright: production build on port 3100 against the local Supabase stack
yarn test:integration  # two-account auth, isolation and CSRF tests (local stack)
# Opt-in, real OpenAI (fraction of a cent): SLAVO_LIVE_OPENAI=1 yarn test:integration tests/integration/mentor-live.spec.ts
# Otherwise local-app.mjs points the app at a local fake OpenAI (scripts/test/fake-openai.mjs, 127.0.0.1:3199)
```

- Smoke and integration tests need the local stack running (`supabase start`) and a fresh database (`supabase db reset`). `scripts/test/local-app.mjs` builds and serves the app against it and refuses any non-local stack. They overwrite `.next`.
- Database changes also need `yarn test:db` (local stack; see §4), `scripts/db/rehearse-local.sh` and `scripts/db/backup-restore-local.sh`. Test IDs as production types them: Porch posts, comments and notifications are uuids; resources are bigints.
- Smoke tests clear `test-results/` on each run. Copy screenshots into `docs/slavo-3.0/screenshots/<phase>/` before re-running.
- New engine behaviour needs unit or property tests:
  - capacity;
  - ordering;
  - determinism;
  - time zones;
  - safety;
  - honest unavailable states.
- New screens need smoke coverage at 390 px and 1440 px with the accessibility helper. Signed-in screens that need saved data (`/app/*`) get the same checks in `tests/integration/workspace.spec.ts` or `journey.spec.ts`; multi-day journeys use `shiftDays` (`tests/integration/learning-helpers.ts`, local stack only). `scripts/qa/seed-local.ts` seeds the synthetic QA accounts.

## 8. Documentation after each phase

- Write `docs/slavo-3.0/NN-<phase>-implementation-report.md`. Include:
  - what was built;
  - decisions applied;
  - files;
  - screenshots;
  - test results;
  - content readiness;
  - limitations;
  - security status;
  - owner actions;
  - the exact next phase.
- Update the affected docs: vision (01), architecture (02), onboarding (03), curriculum (04), data model (06), QA (08), delivery plan (09), the `docs/slavo-3.0/README.md` index, and `docs/FEATURES.md`.
- Stop for review at the end of each phase. Don't start the next phase until the owner approves.
