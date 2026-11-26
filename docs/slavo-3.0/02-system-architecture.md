# 02 — System Architecture

## 1. Shape of the system

Slavo.io stays a **modular monolith**: one Next.js app, its own independent Supabase project for identity and data, Stripe for payments, Vercel for hosting. 3.0 adds new **domains** inside the same app. It adds no new services or deployments, and shares no database, authentication or deployment with LearningWar or any other product.

### 1.1 Incremental App Router migration (approved)

The app moves from the Pages Router to the App Router **incrementally**, route by route, inside the same deployment:

| Rule | Detail |
|---|---|
| New 3.0 surfaces start in `app/` | `/start`, `/academies`, `/tracks/*`, `/app/*` |
| Existing routes stay in `pages/` until migrated | Blog, Porch, auth, Stripe, `/api/*`. Each migration is its own change with the same URL, metadata, sitemap entry and smoke test. |
| No URL changes | Blog URLs and existing links keep working |
| Shared design system | Both routers use `tailwind.config.js`, `styles/globals.css` and the same `next/font` setup ([10](./10-design-system.md)) |
| Data preserved | Existing users, content, subscriptions and community data are untouched by the migration |
| Gates unchanged | The database readiness and security gate still blocks every persistence change |

Status: **started in Phase 01A** ([12 §5](./12-phase-01a-implementation-report.md#5-app-router-migration-status)).
- `app/` now runs alongside `pages/`, with:
  - a root layout;
  - shared `lib/site.ts` metadata, `lib/fonts.ts` fonts and `globals.css`;
  - the `(marketing)`, `(onboarding)` and `(workspace)` route groups;
  - error and not-found boundaries.
- `/academies` and `/tracks/*` are the first App Router routes.
- Phase 01B added `/start` in `(onboarding)` and the first Route Handlers, `POST /api/assessments/issue` and `/score` ([13 §3.5](./13-phase-01b-implementation-report.md#35-assessment-api-route-handlers)). Answer keys live in `*.server.ts` modules guarded by `import "server-only"` (Next's bundled copy), so a Client Component import fails the build.
- No existing route was migrated.
- The Supabase session still lives in browser storage. Server-rendered signed-in pages need a move to cookie sessions (`@supabase/ssr`) first. The proposed design (cookies, middleware, per-request RLS clients, CSRF) is in [13 §9.3](./13-phase-01b-implementation-report.md#93-server-side-session-architecture-future-workspace).
- Rate limiting (`lib/security/rateLimit.ts`) is in memory per instance. Strict global limits need a shared store, which is a dependency decision.

The core idea: **academies and tracks are data.** One set of engines reads the catalog and the learner's profile and produces a schedule. Adding a profession or track means adding catalog data and content, never new code paths.

```
            ┌──────────────────────── Catalog (data) ────────────────────────┐
            │ academies · tracks · professions · skills · skill dependencies │
            │ modules · lessons · exercises · projects · assessment items    │
            │ verified resources · curriculum templates                      │
            └───────────────┬─────────────────────────────┬──────────────────┘
                            │                             │
 Learner ──► Onboarding ──► Assessment engine ──► Curriculum engine ──► Scheduling (Challenge Engine rules)
   │          (profile)     (6–9 items, placement)  (plan: months → weeks → days)   (occurrences, adherence)
   │                                                        │                              │
   │                                                        ▼                              ▼
   └──────────────────────────────────────────────► Learning workspace: Today · Plan · Calendar · Progress
                                                     Practice · Reflection · Projects · PDF roadmap
                                                            │
                                                            ▼ (explicit share only)
                                                          Porch
```

## 2. Domains

| Domain | Responsibility | Builds on |
|---|---|---|
| **Identity** | Supabase auth user; public display profile (name, avatar). No email as public identity. | Existing Supabase auth, `profile` |
| **Catalog** | Academies, tracks, professions, skills, the dependency graph, modules, lessons, exercises, projects, templates. Versioned, published content. | `lib/learning/contracts.ts` (`LearningPath`, `LearningModule`, `Lesson`, `Exercise`) |
| **Resources** | Learning resources with verification records and re-check dates | Blog posts, Free Resources |
| **Onboarding** | The learner profile: background, objective, experience, coding preference, outcomes, duration, availability | New |
| **Assessment** | Question bank, blueprint per track, item selection, scoring, per-skill placement | New. Same evaluation style as `engine.ts` (deterministic criteria, no mastery claims) |
| **Curriculum** | Turns profile + placement + catalog into a versioned plan (objectives, monthly milestones, weekly objectives, daily tasks, projects, assessments, capstone) | New |
| **Scheduling** | Turns plan tasks into dated occurrences; lifecycle, pause, reschedule, adherence | Challenge Engine rules (see §4) |
| **Practice** | Exercise attempts, criteria feedback, improvement attempts | `ExerciseAttempt`, `Feedback` contracts |
| **Reflection** | Daily private reflection; optional explicit sharing to the Porch | Day 1 reflection pattern; Porch |
| **Projects** | Profession-specific projects, milestones, capstone, private deliverables, optional publication | 2.0 "Projects" domain |
| **Progress** | Completion, consistency (adherence, active days) and proficiency, kept separate | `LearningSignals` contract; dashboard streaks |
| **Export** | PDF roadmap rendered from a plan version | New |
| **Community** | Porch posts, comments, likes, notifications | Existing Porch |
| **Monetization** | Stripe products and subscriptions; which tracks are paid is a catalog flag | Existing Stripe flow |

### 2.1 Microlearning and content (Phase 01D, implemented)

| Domain | Responsibility | Code |
|---|---|---|
| **Content** | Platform-independent lesson model (sections by stage, blocks, checks, flashcards, reflection, completion criteria), validation, public shapes without answers | `lib/learning/content/` |
| **Microlearning** | Session formats (12/24/45), session assembly from a plan day, player scripts and shared completion rules | `lib/learning/microlearning/` |
| **Roadmap** | Dependency-free PDF of the plan | `lib/learning/roadmap/` |
| **Progression (02B.2 Part B)** | Composes each saved study day from the roadmap, the verified learner record and the date: recall first, remediation, gated new work, mastery check, explanation, reflection; skill states; the 1/3/7/14/30 review ladder; catch-up, resume and the adaptive schedule (`schedule.ts`, B6). A layer over the engine, not a second engine | `lib/learning/progression/` ([21](./21-phase-02b2-part-b-implementation-report.md)) |

These are pure TypeScript with no React or Next.js. The library, recall bank, engine, assembly, progression and roadmap are server-only. Clients receive `PlayerScript`s and mark knowledge checks through `POST /api/lessons/check`. Web and the future React Native app share these through the server APIs; see [15](./15-mobile-and-microlearning-architecture.md).

### 2.2 Request identity, trust model and API v1 (prepared in 02A, implemented in 02B.1)

| Piece | Responsibility | Code |
|---|---|---|
| **Request identity** | One verified identity per request: bearer token first (mobile), cookie session second (web, 02B). An invalid explicit bearer token is rejected with no cookie fallback; conflicting credentials are rejected; cookie mutations need an allowed origin. | `lib/auth/requestIdentity.ts` (pure), `lib/auth/requestIdentity.server.ts` |
| **Learner database client** | A per-request Supabase client carrying the learner's JWT, so RLS decides ownership. The service role is never used for learner operations. | `supabaseAsLearner` |
| **API v1 contract** | Request and response types for `/api/v1/me/*` and `/api/v1/lessons/:id`, shared by web and mobile | `lib/learning/api/contracts.ts` ([15 §4.2](./15-mobile-and-microlearning-architecture.md#42-version-1-for-saved-progress-contract-02a-built-in-02b2-part-b-local-stack-only)) |
| **Database** | Owner-stamped rows, RLS and column grants, append-only history, and verifying functions (`submit_knowledge_check`, `complete_session`, `start_session`; from 0700 `submit_recall` and `submit_explanation`) | `supabase/migrations/` ([06 §3.2](./06-data-model.md#32-learning-records-phase-02a-migration-0300)) |

| **Web session (02B.1)** | `@supabase/ssr`: the browser client keeps the session in the first-party cookie `sb-slavo-auth` (SameSite=Lax, Secure on HTTPS, not HttpOnly so the legacy browser screens keep working). PKCE sign-in; `/auth/callback` (code exchange), `/auth/confirm` (email token hash), `POST /auth/signout` (origin-checked); `proxy.ts` refreshes the session on page loads only. An old localStorage session moves into the cookie once. | `lib/supabase/*`, `lib/auth/cookieSession.ts`, `lib/auth/ssrServer.ts`, `app/auth/*`, `proxy.ts` ([18 §2](./18-phase-02b1-implementation-report.md#2-session-architecture)) |
| **Route guard (02B.1)** | `requireLearner(req, res)` returns the verified user and a learner-scoped client, or answers 401/403. Every Pages Router learner route uses it; public reads use the sessionless `supabasePublic` with public column lists. | `lib/auth/server.ts`, `lib/supabase/public.ts` |
| **Issuer (02B.1; called from 02B.2 Part B)** | The only server code allowed to create plans and sessions: two service-role-only database functions (`issue_plan`, `issue_session`). From 0700 it stores each session's script and requirements, including recall keys, and placement credit. The service role has no direct writes on learning tables. | `lib/learning/persistence/issuer.server.ts`, migration 0400 |

**Trust model.** The client is trusted for nothing that counts: not its user ID, not a score, not "done", not elapsed time. The server issues each session with its requirements; the database grades check answers against keys the API can't read and decides completion from the recorded evidence. Saved progress is built (Part B, [21](./21-phase-02b2-part-b-implementation-report.md)) but off on production: `LEARNING_PERSISTENCE_ENABLED` stays unset there until the owner approves migration 0700 and persistence. The 02B.1 route code needs migrations 0200–0400, and the `/api/v1/me/*` routes need 0700 before the flag is turned on.

## 3. The engines

There are exactly **three engines**, each shared by every academy:

| Engine | Input | Output | Doc |
|---|---|---|---|
| **Assessment engine** | Learner profile, track, profession, question bank | 6–9 selected items; then per-skill placement (`skip`, `review`, `learn`) | [03](./03-onboarding-and-assessment-engine.md) |
| **Curriculum engine** | Profile, placement, track template, skill graph, resources | A versioned plan: months → weeks → days | [04](./04-curriculum-engine.md) |
| **Scheduling engine** | Plan tasks, start date, time zone, weekly commitment | Dated task occurrences, adherence, lifecycle | §4 below |

All three are **pure TypeScript functions** in `lib/learning/` (catalog in, result out), with database writes kept in thin API handlers. That matches how `engine.ts` works today and lets the whole flow be unit-tested and run as a session preview before persistence is approved.

Proposed module layout:

```
lib/learning/
  contracts.ts          (existing; extended)
  engine.ts             (existing Day 1 rules)
  day-one.ts            (existing content)
  catalog/              academies, tracks, professions, skills, templates (typed data)
  assessment/           blueprint.ts, select.ts, score.ts
  curriculum/           graph.ts, plan.ts, fit.ts, explain.ts
  scheduling/           occurrences.ts, adherence.ts, lifecycle.ts   (ported Challenge Engine rules)
  export/               roadmap-pdf.ts
```

## 4. Challenge Engine reuse

The scope says to reuse Challenge Engine functionality. It lives in the **LearningWar** repository (`docs/learningwar-3.0/02-challenge-engine-design.md`, `04-data-model.md`, migrations `20261214000000_challenge_engine_foundation.sql` and `20261214010000_challenge_operations.sql`).

### What it provides that Slavo needs

| Challenge Engine capability | Slavo 3.0 use |
|---|---|
| Lifecycle: draft, scheduled, active, paused, completed, archived, with defined transitions | A learner's plan lifecycle |
| Duration presets and inclusive end date | 3/6/9/12-month plans (≈ 90/180/270/365 days) |
| Fixed IANA time zone per challenge | Each plan keeps its own time zone |
| Routines → occurrences with stable identity `(challenge, lineage, original date)` | Recurring daily tasks (reflection, practice) |
| Task statuses: pending, completed, partial, skipped, rescheduled, planned rest | Daily task states |
| Pause doesn't shift dates | Same rule for plans |
| **Adherence** = completed required tasks ÷ required tasks due to date (optional, future and rest excluded; no due tasks = unavailable, not 0%) | The **consistency** signal on the dashboard |
| Idempotent, audited task and status events | Safe retries; trustworthy history |
| Owner-scoped reads; writes only through transactional functions | Same security model |
| Bounded generation windows (≤ 366 days) | A 12-month plan fits one window |
| Never writes Porch, XP, streaks or ranks | Keeps scheduling separate from community and progress claims |

### Options (decision D1: resolved, Option A)

| Option | How | Pros | Cons |
|---|---|---|---|
| **A. Port into Slavo (default)** | Copy the schema design and rules into Slavo's own Supabase, adapted to learning (`learning_plans`, `plan_tasks`, …), and port the pure date/adherence helpers into `lib/learning/scheduling/` with their tests | No cross-project dependency (respects the 2.0 rule); one database; full control | Two copies of the rules to keep aligned; record the source version |
| B. Call LearningWar over an API | Slavo creates challenges in LearningWar through a documented API | Single implementation | Cross-product runtime dependency, two auth systems, and the API doesn't exist yet. LearningWar's own docs disagree on whether its schema is deployed ("not applied to any hosted project" vs. "owner reports it live"), and the hosted state hasn't been verified. |
| C. Share one Supabase project | Both apps use the same tables | No duplication | Couples two products' migrations, RLS and releases. Rejected by the 2.0 architecture. |

**Decision: A** (final amendment). Port the patterns and tested scheduling rules, keep them identical, and record the LearningWar commit each port came from. B and C are rejected: the products keep independent databases, authentication, deployments and identities, and they won't be merged.

### Not reused

LearningWar's Mind/Discipline/Body pillars, its AI mentor memory and its Academy UI shell are not part of this scope. Its `SocratesCurriculumInput` contract (`lib/aiMentorCurriculumContract.ts`) has similar fields to Slavo's onboarding profile. Align field names where it's cheap, but don't depend on it.

## 5. Request flow (target)

| Step | Endpoint (proposed) | Notes |
|---|---|---|
| Read catalog | `GET /api/learning/catalog` | Exists (read-only). Extended to academies and tracks. |
| Save onboarding | `PUT /api/learning/profile` | Owner-scoped; validated enums |
| Start assessment | `POST /api/learning/assessments` | Server selects items; returns items without answer keys |
| Submit answers | `POST /api/learning/assessments/{id}/responses` | Server scores; returns placement |
| Generate plan | `POST /api/learning/plans` | Server runs the curriculum engine; stores a plan version |
| Preview plan changes | `POST /api/learning/plans/{id}/preview` | Same engine, no write |
| Activate plan | `POST /api/learning/plans/{id}/activate` | Generates occurrences (scheduling engine) |
| Today | `GET /api/learning/me/today` | Owned tasks for the learner's local date |
| Record task | `POST /api/learning/tasks/{id}/events` | Idempotency key required |
| Submit exercise | `POST /api/learning/attempts` | From 2.0 design |
| Save reflection | `PUT /api/learning/reflections/{date}` | Private |
| Export roadmap | `GET /api/learning/plans/{id}/roadmap.pdf` | Owner only; rendered from a plan version snapshot |

**No mutation accepts a user ID or email.** Identity always comes from the verified Supabase session (2.0 rule).

## 6. AI usage

AI is optional and bounded (decision D5):

| Allowed | Not allowed |
|---|---|
| Rewording objectives and task descriptions for the learner's profession | Choosing which skills a learner needs (the skill graph does) |
| Suggesting example scenarios inside a profession | Adding resources marked "verified" |
| The existing AI mentor answering questions in context | Grading assessments or deciding placement |
| Drafting candidate questions for human review | Claiming mastery or certifying skills |

AI calls go through one provider-independent interface (`lib/ai/`). Today the app uses OpenAI (`gpt-6-luna`, settings in `lib/ai/mentor.server.ts`: model allow-list, output cap, per-attempt timeout, one retry, 50-second overall deadline) for the mentor, on `/mentor` (`pages/api/answerByAi.ts`) and, from B7, in the workspace overlay (`/api/v1/me/ai-mentor/*`, `lib/ai/learningMentor.server.ts`). The overlay's lesson context is resolved on the server from the learner's own session (RLS) and holds only teaching text: no checks, answers, recall questions or learner records reach the provider, and the routes write nothing. Both share one per-learner budget (`lib/ai/mentorLimits.server.ts`); LearningWar uses Anthropic. Choose the provider when the interface is built. **The plan generator must produce a complete, correct plan with AI disabled**, and tests run with AI disabled.

## 7. Security and privacy

All 2.0 rules stand ([`../slavo-2.0/03-system-architecture.md`](../slavo-2.0/03-system-architecture.md)). Added for 3.0:

- **Onboarding answers, assessment responses, placements, plans, reflections and attempts are private** and owner-scoped by RLS.
- Professional background is **sensitive context**. Store only the fields needed. Never show them publicly or send them to an AI provider without a per-feature consent flag.
- Automation and AI lessons teach learners not to paste confidential business data into tools. The product follows the same rule: exercise templates use synthetic data.
- Answer keys stay server-side. The client never receives correct answers before submission.
- The service-role key is used only by trusted server code, never as a substitute for user authorization. Learner reads and writes go through `supabaseAsLearner` (§2.2).
- Fix the existing gaps listed in [`../FEATURES.md` §23](../FEATURES.md#23-known-gaps-and-caveats) before 3.0 persistence ships; they share the same handlers and tables.

## 8. Performance and scale

- Catalog content is static TypeScript/Markdown data, versioned in git and served statically. It moves to the database only when non-developers need to edit it.
- Plan generation is in-memory and bounded: at most ~400 skills × 365 days. Target < 200 ms server-side.
- PDF export renders on demand and caches by plan version.
- The 15-second notification polling and the 2.8 MB blog page data ([`../REDESIGN-BREAKDOWN.md` §11](../REDESIGN-BREAKDOWN.md#113-performance)) should be fixed before the workspace adds load.
