# 16 — Phase 01D Implementation Report: Microlearning Engine & Mobile-Ready Learning Experience

Date: 2026-12-20 · Branch: `develop` (uncommitted) · Base commit: `0eb6d24` (Phase 01C)

This report is for review before the next phase starts.

- Nothing is committed, pushed or deployed.
- No database changes were made, and nothing in this phase stores learner data.
- No AI generates plans or lessons at runtime.
- The 11 new lessons were drafted with AI assistance during development. Like all 18 lessons, they are in `preview` until the content owner reviews them.

---

## 1. Summary

The personal plan from Phase 01C is now a **daily microlearning experience**:

- Each study day is one session of **12 minutes** (Daily Focus), **24 minutes** (Skill Builder) or **45 minutes** (Deep Learning).
- Each session runs **Learn → Practice → Recall → Reflect**.
- After generating a plan, the learner can open **Today** and play the day's session in a universal player:
  - knowledge checks are marked on the server;
  - exercises are self-checked against criteria;
  - flashcards for recall;
  - a written reflection.

  Progress is shown honestly: activities complete a session, time never does.
- The learner can **download a PDF roadmap**, generated from the same plan the app shows.

Content:

- **AI From Zero is fully written for its 3-month path**: 16 lessons, including Day 1.
- **AI for Marketing month one is fully written**: 7 lessons, 5 of them shared with AI From Zero.

All 18 lessons use one platform-independent content model, and all are labelled **preview, awaiting content review**.

The domain stays pure and server-side, so a future React Native app can use the same engine through the same APIs ([15](./15-mobile-and-microlearning-architecture.md)). Everything is still an **unsaved preview**: the database readiness gate hasn't passed.

## 2. Inputs and decisions applied

| Brief item | How it was applied |
|---|---|
| 12/24/45 sessions with default allocations 5/4/2/1, 9/9/4/2, 15/22/5/3 | `lib/learning/microlearning/sessions.ts`. The allocations are defaults; the engine fills `session − reflect` with what the plan needs next. |
| Remove the mandatory 5-minute reflection and the 10-minute minimum for microlearning | Micro rules: reflection = the reflect allocation (1/2/3 min); smallest part 3 min; review slot = the recall allocation |
| Required work ≤ 45 min and ≤ the session | Enforced by capacity. Property test over many schedules. |
| Split long topics and projects without silently dropping content | Parts across days ("part 2 of 3"). A unit test checks that required minutes are conserved. Over capacity → honest no-fit options, now including "a longer session". |
| Keep legacy study-time settings working | `dailyMinutes` requests keep the exact 01C schedules (pinned fingerprints). Onboarding now asks for a session length, with legacy values mapped ≤15→12, ≤30→24, else 45. |
| Platform-independent content model | `lib/learning/content/model.ts`: no React, Next.js or React Native |
| Deterministic session assembly; outlines never playable; time never proof | `lib/learning/microlearning/assemble.ts`, plus completion rules in `player.ts` |
| Don't send protected answer keys to the browser | `toPublicLesson` strips answers and feedback; `POST /api/lessons/check` marks on the server. A unit test scans client imports; a smoke test scans the HTML. |
| Mobile architecture, no second engine, no mobile database | Documented in [15](./15-mobile-and-microlearning-architecture.md); the mobile app is not built |
| No new tracks, no migrations, no persistence, no deployment | Respected |

## 3. What was built

### 3.1 Session formats and engine rules

- **`lib/learning/microlearning/sessions.ts`** provides:
  - `SESSION_MINUTES` (12, 24, 45) and `MAX_SESSION_MINUTES = 45`;
  - `SESSION_FORMATS` (names, descriptions, allocations), stage labels and `sessionForLegacyMinutes`.
- **`lib/learning/curriculum/engine.ts`** (`ENGINE_VERSION engine.2026-12-20.1`). `rulesFor(input)` returns one `ScheduleRules` object, threaded through unit sizing and scheduling:

  | Rule | Legacy | Microlearning |
  |---|---|---|
  | Day minutes | daily minutes | session minutes |
  | Reflection | 5 | reflect allocation |
  | Review slot | 5 | recall allocation |
  | Refresher / milestone | 10 | min(10, learn allocation) |
  | Smallest part | 10 | 3 |
- `PlanInput` takes `sessionMinutes` or legacy `dailyMinutes`, never both (`parsePlanSettings`). `Plan.session` records the format.

### 3.2 Content model and library

- **`lib/learning/content/model.ts`** (`content-model.2026-12-20.1`). A lesson has:
  - id, version, status;
  - skill, module and order;
  - objectives;
  - sections tagged `learn` or `practice`, each with minutes;
  - blocks: text, worked example, code (technical only), callout, exercise and knowledge check;
  - 3–6 flashcards, a reflection prompt, summary, completion criteria, review offsets and an optional safety note.

  `validateLesson` enforces:
  - section minutes equal to the skill's learn and practice minutes;
  - 2–5 checks with 3–4 options, each with feedback and an explanation;
  - at least one worked example and at least one exercise;
  - no links;
  - code only in technical lessons.

  `checkAnswer` reveals the answer and explanation when correct or after 2 attempts.
- **`lib/learning/content/library/`**:

  | File | Lessons | Origin |
  |---|---|---|
  | `afz-module-1.ts` | Day 1 + 5 | Converted from Day 1 and the 01C lessons |
  | `afz-module-2.ts` | 6 | New |
  | `afz-module-3.ts` | 4 | New |
  | `mkt-module-1.ts` | 2 | Converted from 01C |
- **`lib/learning/content/lessons.ts`** is the registry (`LESSONS_VERSION lessons.2026-12-20.1`). Lesson URLs are `/lessons/<id>`; Day 1 is now `/lessons/ai-zero-day-1`.

### 3.3 Session assembly (`lib/learning/microlearning/assemble.ts`)

`ASSEMBLY_VERSION assembly.2026-12-20.1`.

**`buildToday(plan, date, lessons)`** returns a `TodaySession`:

- state `scheduled`, `rest_day`, `before_start` or `after_end`;
- the format, objective and month milestone;
- activities by stage, each marked `lesson`, `outline` or `self_guided`;
- due reviews, the next session and upcoming milestones.

**`buildSessionScript`** turns the day's tasks into a `PlayerScript` in stage order:

| Task | Becomes |
|---|---|
| Lesson and practice parts | The lesson sections that fall in that part (by start minute), so a split lesson plays each section exactly once |
| Reviews and refreshers | Summary plus worked examples |
| Spaced reviews | Flashcards (`self_recall` for outline skills) |
| Milestone checks | A checklist |
| Projects | A project block with a progress note |
| Outlines | An `unavailable` block that never counts as learned |

If the day has no recall task, an optional quick recall is added. The reflection uses the lesson's prompt.

### 3.4 Universal player

- **`lib/learning/microlearning/player.ts`** holds the shared, platform-free script types, `scriptForLesson`, and the completion rules `blockStatus`, `stepDone`, `scriptDone` and `summarize`.
- **`components/Learning/player/LessonPlayer.tsx`**:
  - intro, steps with stage badges and a progress bar, Back and Continue (Continue is enabled when the step's activities are done, with a hint otherwise);
  - an optional "Show time guidance" toggle ("a guide, not a timer");
  - knowledge checks posted to `/api/lessons/check`, flashcards ("Show answer", "I remembered", "Not yet"), written answers, exercise criteria;
  - a completion summary (steps, written answers, checks, cards, outlines not counted).

  Focus moves to each step's heading.
- **`LessonPlayerPage.tsx`**: lesson pages resume from `sessionStorage`, cleared when the account changes.

### 3.5 Today preview

**`components/Learning/onboarding/TodayView.tsx`**, opened from the plan with **Open Today**:

- the date in the learner's time zone and the session card;
- activities, reviews and milestones;
- rest days, a future start, the plan having ended, and outlines;
- "Preview the next session" and "Back to today";
- "Session complete (not saved)".

Player state is kept in memory for the tab and is labelled unsaved.

### 3.6 PDF roadmap

- **`lib/learning/roadmap/pdf.ts`**: a small dependency-free PDF writer (Helvetica, WinAnsi, real glyph widths, wrapping, A4, page numbers).
- **`roadmap.ts`** (`ROADMAP_VERSION roadmap.2026-12-20.1`) prints:
  - "UNSAVED PREVIEW";
  - the path, duration and weekly commitment;
  - milestones and weekly objectives;
  - every scheduled session (date, length, tasks, parts, outline marks);
  - projects and completion criteria, lesson availability, and the versions.

  A unit test reads the PDF's text back and checks it against the plan.

### 3.7 Routes

| Route | Purpose | Limit |
|---|---|---|
| `POST /api/sessions/preview` | Today (or another date) for the plan from the signed handoff | 120 per 10 min |
| `POST /api/plans/roadmap` | The PDF; 409 `PLAN_NO_FIT` | 20 per 10 min |
| `POST /api/lessons/check` | Server-side marking; exact keys; 512 B; 409 `LESSON_CHANGED` | 300 per 10 min |

All three use `readGuardedJson`, the shared limiter, strict parsing and `no-store`. Plans are regenerated on the server from the signed placement.

### 3.8 Onboarding and plan preview

- Onboarding asks for a **session length** ("24 minutes · Skill Builder", the default) instead of minutes per day.
- The plan preview:
  - shows "Each study day: 24-minute Skill Builder";
  - offers "a longer session" as a no-fit option;
  - adds a **Start learning** card (Open Today, Download PDF roadmap).

### 3.9 Documentation

- New: the root [`AGENTS.md`](../../AGENTS.md), [15](./15-mobile-and-microlearning-architecture.md) and this report.
- Updated: [01](./01-product-vision.md), [02](./02-system-architecture.md), [04](./04-curriculum-engine.md), [06](./06-data-model.md), [08](./08-qa-plan.md), [09](./09-delivery-plan.md) and the [README](./README.md).

## 4. Examples

**Fit matrix** (session × days per week; ✓ fits, ✗ the engine offers alternatives):

| Track and duration | 12×3 | 12×5 | 24×3 | 24×5 | 45×3 | 45×5 |
|---|---|---|---|---|---|---|
| AI From Zero, 3 months | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ |
| AI for Marketing, 3 months | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ |
| AI for Marketing, 6 months | ✗ | ✗ | ✓ | ✓ | ✓ | ✓ |
| AI for Marketing, 9 months | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ |
| AI for Marketing, 12 months | ✗ | ✗ | ✓ | ✓ | ✓ | ✓ |

The 12-minute session is honest about its limit. Marketing 9 months fits at 12×5, but the 6- and 12-month templates contain more content and don't. AI From Zero at 12×5 uses 730 of 780 minutes.

**AI for Marketing, 6 months, 24 × 5** (unit-test input): 106 study days.

- Daily required minutes, including the reflection, range from 6 to 24.
- 20 days are full and 27 days are light (6 minutes: one review or practice block plus the reflection).
- Example: on Mon 4 Jan, "Learn: What AI can and cannot do" (10 min) and the reflection (2 min). On Tue 5 Jan, the practice for that lesson.

**Maya's Today** (smoke test, 21 Dec): "Review: What AI can and cannot do" (Learn, 5 min, written lesson) and the reflection (2 min). Her placement made the first topics a review, so the day is short. See §9.

## 5. Files

**New:**

- `AGENTS.md`;
- `lib/learning/microlearning/{sessions,player,assemble}.ts`;
- `lib/learning/content/model.ts`, `lib/learning/content/library/{afz-module-1,afz-module-2,afz-module-3,mkt-module-1}.ts`;
- `lib/learning/curriculum/service.types.ts`;
- `lib/learning/roadmap/{pdf,roadmap}.ts`;
- `app/api/sessions/preview/route.ts`, `app/api/plans/roadmap/route.ts`, `app/api/lessons/check/route.ts`;
- `components/Learning/player/{LessonPlayer,LessonPlayerPage}.tsx`, `components/Learning/onboarding/TodayView.tsx`;
- `tests/unit/{content,microlearning}.test.ts`, `tests/unit/fixtures/legacy-plan-fingerprints.json`, `tests/smoke/player-helpers.ts`;
- `docs/slavo-3.0/15-…`, `16-…` and `screenshots/phase-01d/`.

**Changed:**

- `lib/learning/curriculum/{engine,types,validate,skills,service.server}.ts`;
- `lib/learning/content/lessons.ts`;
- `lib/learning/onboarding/{answers,schedule}.ts`;
- `app/(marketing)/lessons/[lesson]/page.tsx`;
- `components/Learning/onboarding/{ProfileSteps,PlacementSummary,PlanPreview,StartWizard}.tsx`;
- `tests/unit/{curriculum,onboarding,plan-handoff}.test.ts`;
- `tests/smoke/{onboarding,curriculum}.spec.ts`;
- docs 01, 02, 04, 06, 08, 09 and the README.

## 6. Screenshots

In [`screenshots/phase-01d/`](./screenshots/phase-01d/):

| File | Shows |
|---|---|
| `maya-390-1-today.png`, `maya-1440-1-today.png` | Today for Maya (24-minute Skill Builder) |
| `maya-390-2-session-learn.png`, `maya-1440-2-session-learn.png` | The session player, Learn step, time guidance on |
| `maya-390-3-session-complete.png`, `maya-1440-3-session-complete.png` | Session complete (not saved) |
| `lesson-390-1-intro.png` | A lesson's intro |
| `lesson-{390,1440}-2-check.png`, `-3-feedback.png` | A knowledge check and server feedback |
| `lesson-{390,1440}-4-complete.png` | Lesson complete summary |

The 01C plan screenshots are unchanged in `screenshots/phase-01c/`.

## 7. Test results

Final run, 2026-12-20, after the last change:

| Check | Result |
|---|---|
| `yarn typecheck` | Pass, no errors |
| `yarn lint` | 0 errors, 78 warnings (unchanged baseline) |
| `yarn test` (Vitest) | 196 passed in 15 files |
| `yarn build` | Compiled successfully; 3 new dynamic API routes, 18 static lesson pages. `public/sitemap-0.xml` restored afterwards. |
| `yarn test:smoke` (Playwright, port 3100) | 96 passed, 0 failed |

`[WebServer] NoFallbackError` in the smoke log comes from the intentional unknown-lesson 404 request.

**New coverage:**

- **Unit (`microlearning.test.ts`, 21 tests):**
  - formats;
  - the legacy mapping;
  - legacy fingerprints;
  - the per-day cap across many schedules;
  - splitting conserves minutes;
  - prerequisites and safety;
  - the no-fit "longer session" option;
  - assembly of Learn/Practice/Recall/Reflect;
  - each section played once across parts;
  - outlines are never playable;
  - reviews as recall with no keys;
  - today's states, determinism, and completion by activity, not time;
  - reveal after two attempts;
  - lesson scripts;
  - the PDF matches the plan;
  - the service: session, the time-zone "today" boundary, the PDF, and checks.
- **Unit (`content.test.ts`, 7 tests):**
  - every lesson validates;
  - one lesson per skill;
  - AI From Zero and marketing month one are fully covered;
  - no answers in public shapes;
  - the validator rejects bad lessons;
  - feedback per option;
  - client components can't import the library.
- **Smoke (at 390 and 1440 px, with the accessibility and overflow helpers):**
  - all 18 lessons open in the player, `noindex`, with no answers in the HTML;
  - a full lesson walkthrough with resume after reload;
  - module navigation;
  - Maya's Today → session → pause → resume → complete;
  - PDF download;
  - session and roadmap API checks, including tampering;
  - the 01B/01C journeys updated for session lengths.

## 8. Content readiness

| Area | Status |
|---|---|
| AI From Zero, 3 months | **16/16 lesson skills written** (modules 1–3), all `preview` |
| AI for Marketing, month one | **7/7 written** (5 shared foundations + marketing fundamentals + brand safety), `preview` |
| AI for Marketing, months 2+ | Outlines. Shown as "not written yet", never playable; the session says so honestly. |
| External resources | None (the validator rejects links), pending curator approval |

**For the content owner's review:**

- AI From Zero module 3, "personal AI policy", uses an invented "course template" structure. Confirm it fits.
- "Measure value", part 2: the exercise asks for two weeks of tracking, so it can't be finished in one session. It's framed as a starter.
- "Research with sources" uses an invented overstated AI claim ("about 40%") as something to check. It's labelled as the AI's claim, not a fact.
- Module 2's tool-choice example has an invented "Tool B team terms exclude training". It's generic, with no real product.
- Day 1 lost two real names during review: "Stanford" became "a well-known university", and "LinkedIn" became "a professional networking site".
- A few sections run 6–8 minutes. That's fine within the skill totals, but a 12-minute session will split them across days.

## 9. Known limitations

| Limitation | Notes |
|---|---|
| Light days | The engine puts a lesson's practice on a later day and waits for prerequisites. Some days carry only one short block plus the reflection (for example, 27 of 106 days in the example in §4). Required work is never over the session, but sessions aren't always full. Filling them (for example, pulling the next independent skill forward) is an engine change for a later phase. |
| Reviews can wait | As in 01C, a spaced review may wait up to 3 days for capacity |
| 12-minute sessions | Too short for some templates at 3 days a week; the engine offers alternatives |
| Progress isn't saved | Lesson pages use `sessionStorage`; Today uses memory; both are labelled unsaved |
| Milestone checks | Self-assessed checklists until persistence |
| PDF | Uncompressed text and not tagged (not yet fully accessible as specified in [04 §10](./04-curriculum-engine.md#10-pdf-roadmap)). The download name is `slavo-roadmap-<track>-<date>.pdf`. |
| Offline | Mobile offline and sync are designed ([15 §7](./15-mobile-and-microlearning-architecture.md)), not built |

## 10. Security status

### 10.1 Database readiness gate: still blocked

This is unchanged from [14 §10.1](./14-phase-01c-implementation-report.md#101-database-readiness-gate-still-blocked). It still needs:

- the output of `docs/slavo-3.0/sql/readiness-inventory.sql`;
- a staging Supabase project.

No placements, plans, sessions, progress, reflections or journals are persisted.

### 10.2 Cookie sessions and mobile

The review is in [15 §8](./15-mobile-and-microlearning-architecture.md#8-authentication-cookie-sessions-and-mobile):

- `@supabase/ssr` HTTP-only cookies for the web;
- bearer tokens from `expo-secure-store` for mobile;
- one `getRequestUser` helper that accepts either and applies RLS via a per-request client;
- an origin or CSRF check for cookie-authenticated mutations only.

This is compatible with the current bearer-token Pages routes. `@supabase/ssr` is still not installed.

### 10.3 Answer keys

Knowledge-check answers, option feedback and explanations never leave the server except through `/api/lessons/check`, for the option the learner chose. A unit test enforces the client-import boundary, and a smoke test scans the lesson HTML.

### 10.4 Subscription expiry job

**Not activated.** There's no cron in `vercel.json`. It stays off until Stripe `invoice.paid` handling and the existing subscription dates are verified.

### 10.5 Secrets and independence

- No new secrets.
- `ASSESSMENT_HANDOFF_SECRET` signs the placement for the new session and roadmap routes too.
- No `.env` values were read into output or committed.
- No LearningWar code, branding or data.

## 11. Owner actions

1. **Review the 18 lessons** (§8), especially the 11 new ones in `afz-module-2.ts` and `afz-module-3.ts`. Mark reviewed lessons `status: "reviewed"`, which needs a version bump.
2. **Try the flow:** `/start?track=ai-for-marketing` → Generate my plan → **Open Today** → play the session → **Download PDF roadmap**.
3. Decide whether light days (§9) should be filled in a later engine version.
4. Still open from 01C:
   - `ASSESSMENT_HANDOFF_SECRET` on Vercel;
   - optional `RATE_LIMIT_REDIS_REST_*`;
   - run `readiness-inventory.sql` and create a staging project;
   - the 01A configuration items.
5. Note: [14](./14-phase-01c-implementation-report.md) contains its content twice (from commit `0eb6d24`). Remove the duplicate when convenient.

## 12. Manual QA checklist

- [ ] Onboarding offers 12, 24 and 45 minutes; 24 is the default.
- [ ] The plan shows "Each study day: N-minute Name". The 12-minute, 3-day choice for marketing gives a no-fit view with "a longer session".
- [ ] Open Today on a rest day: a rest card and "Preview the next session".
- [ ] Play a session: Continue stays disabled until the activities are done; time guidance toggles; Pause, then Resume, returns to the same step.
- [ ] A wrong answer twice shows the explanation; nothing reveals the answer before that.
- [ ] Outline activities say "not written yet" and are never counted as learned.
- [ ] The PDF opens, says "UNSAVED PREVIEW", and its days match the plan.
- [ ] `/lessons/ai-zero-day-1` through module 3 at phone width.

## 13. Exact next phase: Phase 2 — Database gate, cookie sessions and saved progress

**Prerequisite:** the readiness gate passes. Without staging access, Phase 2 can't start.

**In scope:**

1. **The gate:**
   - inventory review;
   - additive RLS and grant migrations on staging;
   - the cross-account suite;
   - production only with explicit approval.
2. **Cookie sessions** with `@supabase/ssr` and `getRequestUser` (bearer or cookie), plus middleware for `/app/*` and `/start`.
3. **Persistence ([06](./06-data-model.md)):**
   - profiles, placements, plans and plan versions;
   - completions with evidence, reflections and review schedules;
   - owner-only RLS.
4. **The `/api/me/*` routes** from [15 §4.2](./15-mobile-and-microlearning-architecture.md#42-version-1-for-saved-progress-contract-02a-built-in-02b2-part-b-local-stack-only), with server-recomputed completion and idempotent sync.
5. **`/app/today` and `/app/plan`** on saved plans; regeneration keeps completed history.

**Out of scope:**

- the mobile app;
- new tracks;
- runtime AI curriculum;
- the expiry job until Stripe is verified;
- production deployment without approval.

**If the gate is still blocked**, the no-database work is:

- content review fixes;
- AI for Marketing month two lessons;
- an engine version that fills light days.

Each of these needs owner approval first.

Phase 01D is complete and stopped here for review.
