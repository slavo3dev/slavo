# 14 — Phase 01C Implementation Report: Curriculum Engine & Personalized Plan Preview

Date: 2026-12-19 · Branch: `develop` (uncommitted) · Base commit: `b4db330` (Phase 01B)

This report is for review before the next phase starts. Nothing is committed, pushed or deployed. No database changes were made, nothing in this phase stores learner data, and no AI is used to generate plans.

# 14 — Phase 01C Implementation Report: Curriculum Engine & Personalized Plan Preview

Date: 2026-12-19 · Branch: `develop` (uncommitted) · Base commit: `b4db330` (Phase 01B)

This report is for review before the next phase starts. Nothing is committed, pushed or deployed. No database changes were made, nothing in this phase stores learner data, and no AI is used to generate plans.

---

## 1. Summary

After the placement check, a learner can now press **Generate my plan** and get a dated, personal plan for **AI From Zero** (3 months) or **AI for Marketing** (3, 6, 9 or 12 months). A pure, deterministic engine builds the plan on the server from:

- the onboarding answers (including a new **time zone** field);
- a placement the server signed itself. The browser never sends scores.

The plan shows:

- objectives, total time and fit;
- a timeline and monthly milestones;
- weekly objectives and daily tasks;
- projects, resources, and why each skill is included, shortened or left out.

If the work doesn't fit the learner's time, the engine refuses to cram. It offers tested alternatives instead: a focused plan, more minutes, more days or a longer plan. The learner can change their schedule and regenerate without retaking the check.

The plan is still an **unsaved preview**: nothing is persisted until the database readiness gate passes.

Content:

- **Seven new lessons** are written: AI From Zero module one, plus the first two AI for Marketing month-one lessons. Each has an objective, explanation, example, exercise and completion criteria.
- Day 1 now leads into them.
- Every other plan task is clearly labelled an **outline**, not a lesson.

Checks (final run, §7):

- typecheck clean;
- **168/168** unit tests;
- lint 0 errors;
- build OK;
- **94/94** smoke tests.

## 2. Inputs and approved decisions applied

**Inputs read:** docs 03, 04, 08 and 09, and the 01B report ([13](./13-phase-01b-implementation-report.md)). **`AGENTS.md` does not exist in this repository**, so no agent instructions file was applied. The docs and the brief were the reference.

| Decision                                                                                | Applied                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01B reviewed and committed                                                              | Built on `b4db330`                                                                                                                                                                                                                                                                                        |
| Recommendation-table amendments approved (all three)                                    | Kept as committed in 01B; no further rule changes                                                                                                                                                                                                                                                         |
| Reposition Ari as a professional AI Learning and Career Mentor; public name "AI Mentor" | The system prompt (`pages/api/answerByAi.ts`) is now a professional learning and career mentor. The habits, discipline and motivation guidance is removed. UI labels in `components/OpenAI` and `components/MentorAI` now say "AI Mentor". The internal id `ari` is kept so stored settings keep working. |
| Approve `@supabase/ssr` for upcoming server-side auth                                   | Approved for Phase 2. **Not installed yet**, because nothing in 01C needs a session (§9.3).                                                                                                                                                                                                               |
| Approve a shared Redis-compatible rate-limit store                                      | Built behind a provider-independent interface (§3.6). It stays in memory until the environment variables are set.                                                                                                                                                                                         |
| Preserve the visual identity                                                            | Only existing tokens and primitives are used                                                                                                                                                                                                                                                              |
| Complete independence from LearningWar                                                  | No LearningWar or habit content in the plan, lessons or mentor                                                                                                                                                                                                                                            |

## 3. What was built

### 3.1 Skill graph (`lib/learning/curriculum/skills.ts`)

Version `skills.2026-12-19.1`: **41 reviewed skills**.

| Group              | Count | Examples                                                                                                                                                                                                                                       |
| ------------------ | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Universal AI       | 16    | `ai.limits` (Day 1), `ai.how-llms-work`, `ai.prompt-structure`, `ai.verify-claims`, `ai.human-oversight`, `ai.research-with-sources`, `ai.bias-fairness`, `ai.disclosure`, `ai.personal-policy`, `ai.measure-value`                            |
| Data               | 2     | `data.confidentiality`, `data.spreadsheet-basics`                                                                                                                                                                                              |
| Marketing          | 20    | `mkt.marketing-fundamentals`, `mkt.brand-safety`, `mkt.brand-voice`, `mkt.audience-research`, `mkt.campaign-brief`, `mkt.content-workflow`, `mkt.copy-testing`, `mkt.personalization-privacy`, `mkt.ai-guidelines`, `mkt.automate-reporting` … |
| No-code automation | 3     | `auto.identify-repetitive-work`, `auto.map-a-workflow`, `auto.triggers-actions`                                                                                                                                                                |

Every skill carries:

- a stable ID and level;
- objectives;
- prerequisites;
- learn, practice and review minutes;
- `requiresCoding` (false for all 41);
- a safety flag with guidance;
- a practice activity and an assessment check;
- completion criteria;
- resources. Resources are only links to lessons written in this repository; there are no external links.

**Essential skills** are in every plan and can never be skipped:

- `data.confidentiality`;
- `ai.verify-claims`;
- `ai.human-oversight`;
- for marketing, also `mkt.brand-safety`.

**Validation** (`graph.ts → validateSkillGraph`) checks:

- unique IDs;
- no cycles (it reports the cycle path);
- no missing prerequisites;
- no non-coding skill that depends on a coding skill;
- every lesson reference exists;
- every catalog skill is covered;
- positive durations.

### 3.2 Templates (`lib/learning/curriculum/templates.ts`)

Versioned per template (for example `ai-for-marketing.6m.tpl.1`). Every template has exactly one month per plan month, and each month has:

- a milestone and an objective;
- core and elective skills;
- a project (or the capstone in the final month);
- measurable completion criteria.

| Template                    | Months                                                                                     | Skills | Projects (minutes)                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------- |
| AI From Zero, 3 months      | 1 Use AI safely · 2 Get useful results · 3 Make AI part of your work                       | 16     | Safe-use checklist (30) · Verified summary (30) · Capstone: personal AI use policy and workflow (90) |
| AI for Marketing, 3 months  | Use AI safely in marketing · Prompt and brief with AI · Capstone                           | 14     | Campaign brief (60) · Capstone: AI campaign playbook (120)                                           |
| AI for Marketing, 6 months  | + AI for research and insight · Create campaigns and content · Measure and report          | 23     | + Customer insights (60) · Content calendar (75) · Performance report (60) · Capstone (150)          |
| AI for Marketing, 9 months  | + Launch across channels · Test and improve · Automate one reporting task (no code)        | 30     | + Channel launch, Copy test readout, Automated weekly report · Capstone (180)                        |
| AI for Marketing, 12 months | + Responsible creative and personalization · Find work worth automating · Lead AI adoption | 39     | + Competitor pack, Team AI guidelines · Capstone (240)                                               |

**Longer plans add real skills and projects, not filler.** A unit test checks that each longer marketing template keeps every skill of the shorter one, adds at least three more skills and at least one more project, and never repeats a milestone.

AI From Zero stays a 3-month track: longer AI From Zero durations are not offered and remain future work, as approved.

**Template validation** checks:

- the month count matches the duration;
- the version prefix matches;
- exactly one capstone, in the final month;
- every prerequisite is taught in the same month or earlier;
- no coding skill on a no-code track;
- no core skill depends on an elective;
- every essential skill is core in month 1;
- every project's skills are present;
- every track outcome maps to a skill.

### 3.3 Engine (`lib/learning/curriculum/engine.ts`)

Version `engine.2026-12-19.1`. The engine is pure: no clock, randomness, network or AI. Its inputs are:

- track and profession;
- role and objective;
- chosen outcomes;
- placement;
- coding preference;
- duration;
- daily minutes and study days;
- start date and time zone;
- scope (`full` or `core`).

**How it works:**

1. **Selection.** It takes the template's skills (core only when scope is `core`), plus all essentials. Electives dropped by a `core` plan are listed as left out, with a reason.

2. **Treatment by placement.**

   | Placement                                                                     | Treatment                                                   |
   | ----------------------------------------------------------------------------- | ----------------------------------------------------------- |
   | `skip`                                                                        | 10-minute refresher (essential skills get a review instead) |
   | `review`                                                                      | Shorter review lesson plus practice                         |
   | `learn`                                                                       | Full lesson plus practice                                   |
   | Not measured: a prerequisite of a skipped skill                               | Review (inferred, 03 §3.6)                                  |
   | Not measured: foundation-level and non-essential, for an intermediate starter | Review                                                      |
   | Not measured: otherwise                                                       | Full lesson plus practice                                   |

3. **Ordering.** Within each month the order is topological. Ties go to essentials first, then the learner's goal skills (from their chosen outcomes and objective), then template order.

4. **Day-by-day scheduling.** Months follow calendar month boundaries from the start date. Each study day has a capacity of daily minutes − 5, because a 5-minute reflection is always reserved.
   - Spaced reviews come at +2, +7, +21 and +60 days after a skill's practice. One 5-minute slot covers two skills, and a review becomes urgent 3 days after it's due.
   - Then lessons, practice and projects, paced evenly across the month.
   - Long units split into parts of at least 10 minutes.
   - Every month ends with a 10-minute milestone check.
   - Days without tasks are buffer days.

5. **Capacity is a hard limit.** No day's required tasks exceed the learner's daily minutes. A property test checks this across 150 combinations of track, duration, daily minutes and study days.

6. **Fit.** Status is `fits` (≤ 90% of available time), `full` or `reduced` (a core plan). If the plan can't be placed, the engine returns **no fit** with options. Each option is verified by generating it:
   - a focused (core) plan;
   - the next daily-minutes setting that fits;
   - additional study days;
   - a longer duration.

7. **Explanations.** Each skill gets reasons:
   - "Required safety topic: every plan includes it."
   - the placement outcome (for example "Shortened: you showed you know …");
   - "Supports your goal: …";
   - "Needed before …";
   - "Core skill for month N" or "included because your plan has room".

8. **Versions.** Every plan carries `{engine, template, skillGraph, lessons, catalog, assessment{blueprint, bank}}`, so it can be reproduced.

Calendar math (`dates.ts`) uses date-only arithmetic in UTC, so daylight-saving changes, month ends and leap years never skip or repeat a day. "Today" is computed in the learner's time zone. The start date must be from today to 90 days ahead in that zone; the server allows one day of grace for date-line differences.

### 3.4 Secure placement handoff (`lib/learning/assessment/handoff.server.ts`)

- `POST /api/assessments/score` now returns `{ placement, handoff }`. The handoff is an **HMAC-SHA256-signed token** over the verified placement: track, blueprint and bank versions, profile, starting level, per-skill placement, issued-at and expiry. It's valid for **2 hours**, with 60 seconds of clock skew allowed.
- `POST /api/plans/preview` takes `{ handoff, profile, plan settings }`. It accepts **no scores or placements from the browser**. It verifies the token and then generates the plan from the token's placement.
- Rejected:

  | Problem                                   | Response                   |
  | ----------------------------------------- | -------------------------- |
  | Tampered or malformed token               | 400 `INVALID_HANDOFF`      |
  | Expired                                   | 410 `HANDOFF_EXPIRED`      |
  | Bank or blueprint changed since the check | 409 `HANDOFF_INCOMPATIBLE` |
  | Track or profile differs from the request | 409 `HANDOFF_MISMATCH`     |
  | A safety skill marked `skip`              | 400 `INVALID_HANDOFF`      |

- Strict request parsing: exact keys only (a `placement` or score field is rejected), a 6 KB body limit, a JSON content-type check, and rate limiting (60 per 10 minutes). There is no origin check: the route uses no cookies or credentials, so there's nothing for a cross-site request to abuse. Cookie sessions in Phase 2 add one (§10.2).
- The secret is `ASSESSMENT_HANDOFF_SECRET` (at least 32 characters, server-only). If it's unset, local and preview runs use a per-process random key. **In Vercel production the routes return 503 `NOT_CONFIGURED`** instead of running with a weak key.
- Nothing is written to a database. The preview stays limited to the browser session, as in 01B.

### 3.5 Plan preview UI (`components/Learning/onboarding/PlanPreview.tsx`)

The placement summary's "coming next phase" message is gone. In its place:

- a note that this is an unsaved preview, built on the server without AI;
- an accent **Generate my plan** button.

The plan view contains:

- **Badges:** Unsaved preview, fit status, scope.
- **A summary card:** dates, total and weekly hours, and the time-fit message.
- **An outline note:** "Tasks marked _Outline_ have a title and goal, but the lesson isn't written yet."
- **Objectives:** each goal with the skills that serve it.
- **Timeline:** one row per month, with dates and hours.
- **Month by month:** expandable months (month 1 open), each with its objective, completion criteria and expandable weeks (week 1 open). Each week has its weekly objective and dated days with tasks, minutes and a content badge: _Written lesson_, _Outline: lesson not written yet_ or _Self-guided_. Buffer days are marked.
- **Projects:** brief, a line tailoring it to the learner's profession, deliverables, month and minutes.
- **Why each skill is in your plan:** treatment, safety badge and reasons, plus skills left out and why.
- **Learning resources:** links only to written lessons.
- **How you'll know you've finished:** per-month completion criteria.
- **Change your schedule and regenerate:** duration, minutes, days, start date and time zone. The placement is reused.
- **Footer:** versions; Back to your placement, Retake, Start over.

The no-fit view shows the needed and available hours and the options, each with a **Use this** button.

Accessibility:

- every month and week uses native `<details>`, so it works with the keyboard and screen readers;
- focus moves to the plan heading;
- the smoke suite's accessibility checks (one `h1` and `main`, `lang`, every input labelled, every link and button named) pass at 390 px and 1440 px;
- there is no horizontal overflow.

The plan view doesn't import lesson text, so lessons aren't shipped in client bundles. A scan confirmed this (§7).

### 3.6 Shared rate-limit store (`lib/security/rateLimitStore.ts`)

- An async `SharedRateLimiter` interface with two stores:
  - **memory** (default);
  - **Redis over REST**, using the Upstash protocol, which any compatible provider supports. Its pipeline is `SET NX PX`, `INCR`, `PTTL`, and keys are SHA-256 hashed (`rl:<name>:<hash>`), so no raw IP addresses are stored.
- Redis turns on only when both `RATE_LIMIT_REDIS_REST_URL` (https) and `RATE_LIMIT_REDIS_REST_TOKEN` are set. If Redis errors, the limiter falls back to memory instead of failing open with no limit.
- Now used by:
  - assessment issue and score (30 per 10 minutes);
  - plan preview (60 per 10 minutes);
  - AI Mentor (5 per minute and 30 per hour).

### 3.7 Content

| Lesson                                              | Skill                        | Route                                           |
| --------------------------------------------------- | ---------------------------- | ----------------------------------------------- |
| Day 1: What AI Can and Cannot Do (existing)         | `ai.limits`                  | `/learn/ai-from-zero/day-1`                     |
| How generative AI produces answers                  | `ai.how-llms-work`           | `/lessons/afz-how-ai-answers`                   |
| Protect confidential information                    | `data.confidentiality`       | `/lessons/afz-protect-confidential-information` |
| Verify AI-generated claims                          | `ai.verify-claims`           | `/lessons/afz-verify-ai-claims`                 |
| Keep a person responsible for AI-assisted decisions | `ai.human-oversight`         | `/lessons/afz-keep-a-person-responsible`        |
| Structure a clear prompt                            | `ai.prompt-structure`        | `/lessons/afz-structure-a-prompt`               |
| Marketing fundamentals for working with AI          | `mkt.marketing-fundamentals` | `/lessons/mkt-marketing-fundamentals-for-ai`    |
| Brand safety, claims and disclosure                 | `mkt.brand-safety`           | `/lessons/mkt-brand-safety`                     |

- Each new lesson has an objective, explanation, worked example, exercise (`#exercise`, which practice tasks link to), a quick self-check and completion criteria.
- The pages are static, `noindex`, and marked as a preview.
- Day 1 now links "Next in module one" to the first new lesson, and the AI From Zero lessons link through the module in order.
- AI for Marketing's catalog status moves from "assessment only" to **preview**, with "Read the first lesson".
- **No external resources or links were invented**; a unit test enforces this.
- All examples use invented names and data.

## 4. Curriculum examples

These are real engine output (start Monday 2027-01-04, Europe/Belgrade, beginner placement unless noted).

**A. AI From Zero, 3 months, 30 min × Mon/Wed/Fri: fits.**

- 16.4 h required of 19.5 h available; 16 skills; 3 projects.

| Month | Milestone                 | Minutes | Skills                                                                                                             |
| ----- | ------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| 1     | Use AI safely             | 325     | ai.limits, data.confidentiality, ai.verify-claims, ai.human-oversight, ai.how-llms-work, ai.prompt-structure       |
| 2     | Get useful results        | 320     | ai.context-and-examples, ai.everyday-tasks, ai.iterate, ai.summarize-faithfully, ai.bias-fairness, ai.choose-tools |
| 3     | Make AI part of your work | 340     | ai.disclosure, ai.personal-policy, ai.research-with-sources, ai.measure-value + capstone                           |

Week 1 ("By the end of this week you can distinguish drafting help from trustworthy evidence …"):

| Date      | Tasks                                                                                                             |
| --------- | ----------------------------------------------------------------------------------------------------------------- |
| Mon 4 Jan | Learn: What AI can and cannot do (10, written: Day 1) · Reflection (5)                                            |
| Wed 6 Jan | Practice: What AI can and cannot do (10) · Learn: Protect confidential information (15, written) · Reflection (5) |
| Fri 8 Jan | Practice: Protect confidential information (15) · Spaced review (5) · Reflection (5)                              |

**B. AI for Marketing, 6 months, 30 min × 5 days, intermediate (prompt structure `skip`, AI limits `review`): fits.**

- 32.8 h of 65 h; 23 skills.
- What AI can and cannot do becomes "Review" (5 min) instead of a full lesson.
- Months: Use AI safely in marketing (350 min) → Prompt and brief with AI (265) → AI for research and insight (335) → Create campaigns and content (390) → Measure and report (310) → Capstone (315).

**C. AI for Marketing, 3 months, 30 min × Mon/Wed/Fri: doesn't fit.**

- The message: about 18 h needed, about 20 h available in total. Lessons build on each other and reviews need spacing, so some days would be overloaded.
- Options offered, each verified: _Study 45 minutes a day_ · _Add Tuesday_ · _Make it a 6-month plan_.

**D. AI for Marketing, 12 months, 30 min × Mon/Wed/Fri: fits.**

- 57.5 h of 78.5 h; 39 skills; 8 projects including a 240-minute capstone.
- Months 9–11 cover no-code automation and leading AI adoption.

Plan sizes: about 40 KB (3 months) to about 140 KB (12 months) of JSON. Weekly peak load stays within the learner's weekly minutes. Typical weeks are 85–125 minutes at 30 × 5.

## 5. Files

**New:**

| Area            | Files                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------ |
| Curriculum      | `lib/learning/curriculum/{types,skills,templates,dates,graph,engine,validate,service.server}.ts`                   |
| Content         | `lib/learning/content/lessons.ts`, `app/(marketing)/lessons/[lesson]/page.tsx`                                     |
| Handoff and API | `lib/learning/assessment/handoff.server.ts`, `app/api/plans/preview/route.ts`                                      |
| Rate limits     | `lib/security/rateLimitStore.ts`                                                                                   |
| UI              | `components/Learning/onboarding/PlanPreview.tsx`                                                                   |
| Tests           | `tests/unit/curriculum.test.ts` (25), `tests/unit/plan-handoff.test.ts` (11), `tests/smoke/curriculum.spec.ts` (3) |

**Modified:**

- **Assessment:**
  - `app/api/assessments/{issue,score}/route.ts`: shared limiter; score returns the handoff;
  - `lib/learning/assessment/{types,http.server}.ts`.
- **Onboarding:**
  - `components/Learning/onboarding/{StartWizard,AssessmentRunner,PlacementSummary,ProfileSteps}.tsx`: plan phase, time zone, Generate;
  - `lib/learning/onboarding/answers.ts`: `timeZone`.
- **Catalog:**
  - `lib/learning/catalog/tracks.ts`: AI for Marketing is a preview;
  - `lib/learning/catalog/reference.ts`: catalog version `2026-12-19.1`.
- **Day 1:** `pages/learn/ai-from-zero/day-1.tsx` (next-lesson link).
- **AI Mentor:** `pages/api/answerByAi.ts`, `components/OpenAI/index.tsx`, `components/MentorAI/index.tsx`.
- **Tests:** `tests/unit/{catalog,assessment,assessment-routes}.test.ts`, `tests/smoke/onboarding.spec.ts`.

## 6. Screenshots

In [`screenshots/phase-01c/`](./screenshots/phase-01c/):

| File                   | Shows                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `maya-1440-1-plan.png` | Maya (marketing manager), 6-month plan at 1440 px: summary, timeline, months, projects, explanations |
| `maya-390-1-plan.png`  | The same plan at 390 px                                                                              |
| `no-fit-1440.png`      | The no-fit view with its option                                                                      |
| `lesson-390.png`       | "Protect confidential information" lesson at 390 px                                                  |

The full-page lesson capture shows the fixed site header partway down the page. That's how Playwright stitches full-page screenshots, not a layout bug.

## 7. Test results

| Check                                            | Result                                                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `yarn typecheck`                                 | ✅ clean                                                                                                           |
| `yarn test` (Vitest)                             | ✅ **168/168** in 13 files (01B: 132)                                                                              |
| `yarn lint`                                      | ✅ 0 errors; 78 warnings, all pre-existing, none in new files                                                      |
| `yarn build`                                     | ✅ 218 pages; `/api/plans/preview` and `/start` are dynamic; 7 lesson pages are static                             |
| `yarn test:smoke` (Playwright, production build) | ✅ **94/94** (01B: 89)                                                                                             |
| Client-bundle scan of `.next/static`             | ✅ No `ASSESSMENT_HANDOFF_SECRET`, `RATE_LIMIT_REDIS`, the handoff signing prefix, answer keys or lesson body text |

**Coverage of the brief's test list:**

| Required                                  | Where                                                                                                                                                                                           |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All durations (AFZ 3; Marketing 3/6/9/12) | `curriculum.test.ts` "generates a plan for every supported duration"; smoke E1 (6 months), E8 (AFZ 3)                                                                                           |
| Beginner and intermediate                 | "shortens what the placement shows the learner knows"                                                                                                                                           |
| Determinism                               | "same input always gives the same plan" (deep equality)                                                                                                                                         |
| Dependency ordering                       | "schedules every hard prerequisite before the skills that need it"                                                                                                                              |
| Capacity                                  | Property test over 150 combinations (track × duration × 6 daily-minute settings × 5 day patterns); no day over daily minutes                                                                    |
| Time zones and date boundaries            | Date-line "today", strict zone validation, daylight-saving, month ends, leap years, start-date window with grace                                                                                |
| Safety                                    | "always includes the essential safety, confidentiality and verification skills", including when placed `skip`; a handoff with safety `skip` is rejected                                         |
| Non-coding restrictions                   | "never schedules coding skills on a no-code track, whatever the learner's preference"; graph and template coding validation                                                                     |
| Invalid and tampered results              | `plan-handoff.test.ts`: tampered payload or signature, expired, wrong version, wrong track or profile, missing secret in production, extra keys, client-sent scores ignored                     |
| No fit                                    | "refuses to cram … every option really fits"; smoke E1b clicks an option                                                                                                                        |
| Regeneration                              | Unit: new schedule, same placement; smoke E1: revise to 1 hour/day → regenerated                                                                                                                |
| Responsive layouts                        | Smoke at 390 and 1440 px with overflow checks                                                                                                                                                   |
| Accessibility                             | Accessibility helper (landmarks, single `h1`, labels, accessible names) on the plan and no-fit views; lesson heading structure; keyboard-reachable `<details>`. No axe-core in the project yet. |
| Regressions                               | All 01A and 01B unit and smoke tests still pass                                                                                                                                                 |

## 8. Content readiness

| Content                      | State                                                                                                                                                          |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI From Zero Day 1           | Existing preview, now part of module one                                                                                                                       |
| 7 new lessons (§3.7)         | **Written, awaiting owner review.** Status `preview`.                                                                                                          |
| Remaining 33 skills' lessons | **Outlines only:** objectives, practice and completion criteria are defined, but there's no lesson text. The UI labels them "Outline: lesson not written yet". |
| Projects and capstones       | Fully specified briefs, deliverables and completion criteria                                                                                                   |
| External resources           | None. No links were invented; adding vetted resources is an owner decision.                                                                                    |

## 9. Known limitations

| Limitation                                                                   | Notes                                                                                                                                               |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| The handoff isn't bound to an account                                        | It proves the server scored the placement, not who took it. That's acceptable while nothing is saved. Phase 2 binds placements to the session user. |
| Without `ASSESSMENT_HANDOFF_SECRET`, local and preview use a per-process key | Tokens break across server instances or restarts ("couldn't be verified", retake). Production refuses to run without the secret.                    |
| Rate limits are per instance until Redis is configured                       | Same as 01B; the store is ready (§3.6).                                                                                                             |
| Check-ins are self-assessed                                                  | The quick checks and completion criteria aren't graded; grading needs persistence.                                                                  |
| No persistence, PDF or calendar export                                       | Out of scope; Phase 2 and later.                                                                                                                    |
| Time-zone list                                                               | Uses the browser's supported zones when available, otherwise a short common list.                                                                   |
| Prerequisite inference is one level                                          | An unmeasured prerequisite of a skipped skill becomes a review; deeper inference is deliberately conservative.                                      |
| No-fit wording                                                               | When total hours look sufficient but ordering prevents a fit, the message explains this (fixed in this phase after review of example C).            |

## 10. Security status

### 10.1 Database readiness gate: still blocked

Unchanged from [13 §9.1](./13-phase-01b-implementation-report.md#91-database-readiness-gate-still-blocked). It needs:

- the output of `docs/slavo-3.0/sql/readiness-inventory.sql`;
- a staging or disposable Supabase project.

Until the gate passes, **no curriculum, placement or progress is persisted**, and this phase stores nothing.

**Priority order once access exists:**

1. Staging project.
2. Cross-account tests ([13 §9.2](./13-phase-01b-implementation-report.md#92-owner-only-access-test-plan-two-accounts)).
3. RLS policies and grants: revoke `anon` writes on Porch, comments and sources; remove columns holding emails and like lists; owner-only profile reads.

### 10.2 Cookie-session migration (prepared for Phase 2)

`@supabase/ssr` is approved but not installed. The plan in [13 §9.3](./13-phase-01b-implementation-report.md#93-server-side-session-architecture-future-workspace) stands:

- HTTP-only cookie sessions;
- middleware on `/app/*` and `/start`;
- per-request clients so that RLS enforces ownership;
- bearer routes kept during the transition;
- an origin check or CSRF token on cookie-authenticated mutations.

The plan handoff fits this: in Phase 2 the score route will save the placement for the session user, and the plan route will load it by user instead of a token.

### 10.3 Shared rate limit

Ready (§3.6). It turns on when `RATE_LIMIT_REDIS_REST_URL` and `RATE_LIMIT_REDIS_REST_TOKEN` are set on Vercel.

### 10.4 Subscription expiry job

**Not activated.** There is no `vercel.json` cron, and nothing in this phase schedules it. It stays off until Stripe renewal (`invoice.paid`) and existing subscription dates are verified ([13 §9.4](./13-phase-01b-implementation-report.md#94-stripe-test-mode-verification-not-executed)).

### 10.5 Secrets

All secrets stay server-only:

- `SUPABASE_SERVICE_ROLE_KEY`;
- Stripe, OpenAI, Mailchimp and Resend;
- `ASSESSMENT_HANDOFF_SECRET`;
- `RATE_LIMIT_*`.

No `.env` values were read into output or committed.

## 11. Owner actions

1. **Set `ASSESSMENT_HANDOFF_SECRET`** on Vercel (preview and production): a random string of at least 32 characters, for example `openssl rand -base64 48`. Without it, production plan previews return "not configured".
2. Optional: **`RATE_LIMIT_REDIS_REST_URL` and `RATE_LIMIT_REDIS_REST_TOKEN`** (Upstash or any compatible REST Redis) for shared rate limits.
3. **Run `readiness-inventory.sql`** and share the output, then **create a staging Supabase project**.
4. **Review the content:**
   - the 7 lessons in `lib/learning/content/lessons.ts`;
   - the 41 skills and 5 templates;
   - the 33 assessment questions (from 01B).
5. Decide whether to add vetted external resources, and which ones.
6. The Phase 01A configuration items are still open: Stripe events, the Supabase redirect allow-list, `CRON_SECRET`, and the service role key on Vercel.

## 12. Manual QA checklist

- [ ] `/start?track=ai-for-marketing`: complete onboarding (pick a time zone), take the check, press **Generate my plan**. The plan appears with "Unsaved preview".
- [ ] Expand months and weeks with the keyboard (Tab, Enter or Space).
- [ ] Day 1 and the safety lessons open from plan tasks. Other tasks show "Outline: lesson not written yet".
- [ ] Choose 3 months, 15 minutes, Mon/Wed/Fri → no-fit view; **Use this** → a plan.
- [ ] **Change your schedule** → regenerate without retaking the check.
- [ ] Wait more than 2 hours (or restart the local server without the secret) → regenerate → asks you to retake.
- [ ] AI From Zero: 3 months only; capstone in month 3.
- [ ] `/lessons/*`: each lesson reads well at mobile width; Day 1 → "Next in module one".
- [ ] AI Mentor: the name shows as "AI Mentor"; answers are professional, with no habit-coaching language.

## 13. Exact next phase: Phase 2 — Database gate, cookie sessions and saved plans

**Prerequisite:** the readiness gate passes (§10.1). Without staging access, Phase 2 can't start.

**In scope:**

1. **Gate:**
   - inventory review;
   - additive, reviewed RLS and grant migrations, on staging first;
   - the cross-account Playwright suite (`E2E_USER_A/B`);
   - the production migration only after explicit approval.
2. **Cookie sessions** with `@supabase/ssr` (§10.2), plus middleware for `/app/*` and `/start`.
3. **Persistence (06):**
   - tables `learner_profiles`, `placements`, `plans`, `plan_tasks`, `task_completions`, `reflections`;
   - owner-only RLS;
   - plans store their versions;
   - the placement is saved server-side, replacing the handoff for signed-in learners.
4. **Workspace:** `/app/today`, `/app/plan`, task completion, reflections, rescheduling missed days with the same engine.
5. **Content:** complete AI From Zero months 2–3 and AI for Marketing month 1 (owner-reviewed), replacing outlines.

**Out of scope:**

- new tracks;
- AI-generated curriculum;
- paid AI for planning;
- the subscription expiry job until Stripe is verified;
- production deployment without approval.

**If the gate is still blocked when this review ends**, the work that needs no database is the rest of [09 Phase 1](./09-delivery-plan.md#phase-1--end-to-end-slice-session-preview), as a **Phase 01D**:

- writing AI From Zero lessons for months 2–3 and the rest of marketing month 1;
- a PDF roadmap from the in-memory plan;
- a session-only `/app/today` view of the current plan.

Persistence stays out until the gate passes.

Phase 01C is complete and stopped here for review.

---

## 1. Summary

After the placement check, a learner can now press **Generate my plan** and get a dated, personal plan for **AI From Zero** (3 months) or **AI for Marketing** (3, 6, 9 or 12 months). A pure, deterministic engine builds the plan on the server from:

- the onboarding answers (including a new **time zone** field);
- a placement the server signed itself. The browser never sends scores.

The plan shows:

- objectives, total time and fit;
- a timeline and monthly milestones;
- weekly objectives and daily tasks;
- projects, resources, and why each skill is included, shortened or left out.

If the work doesn't fit the learner's time, the engine refuses to cram. It offers tested alternatives instead: a focused plan, more minutes, more days or a longer plan. The learner can change their schedule and regenerate without retaking the check.

The plan is still an **unsaved preview**: nothing is persisted until the database readiness gate passes.

Content:

- **Seven new lessons** are written: AI From Zero module one, plus the first two AI for Marketing month-one lessons. Each has an objective, explanation, example, exercise and completion criteria.
- Day 1 now leads into them.
- Every other plan task is clearly labelled an **outline**, not a lesson.

Checks (final run, §7):

- typecheck clean;
- **168/168** unit tests;
- lint 0 errors;
- build OK;
- **94/94** smoke tests.

## 2. Inputs and approved decisions applied

**Inputs read:** docs 03, 04, 08 and 09, and the 01B report ([13](./13-phase-01b-implementation-report.md)). **`AGENTS.md` does not exist in this repository**, so no agent instructions file was applied. The docs and the brief were the reference.

| Decision                                                                                | Applied                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01B reviewed and committed                                                              | Built on `b4db330`                                                                                                                                                                                                                                                                                        |
| Recommendation-table amendments approved (all three)                                    | Kept as committed in 01B; no further rule changes                                                                                                                                                                                                                                                         |
| Reposition Ari as a professional AI Learning and Career Mentor; public name "AI Mentor" | The system prompt (`pages/api/answerByAi.ts`) is now a professional learning and career mentor. The habits, discipline and motivation guidance is removed. UI labels in `components/OpenAI` and `components/MentorAI` now say "AI Mentor". The internal id `ari` is kept so stored settings keep working. |
| Approve `@supabase/ssr` for upcoming server-side auth                                   | Approved for Phase 2. **Not installed yet**, because nothing in 01C needs a session (§9.3).                                                                                                                                                                                                               |
| Approve a shared Redis-compatible rate-limit store                                      | Built behind a provider-independent interface (§3.6). It stays in memory until the environment variables are set.                                                                                                                                                                                         |
| Preserve the visual identity                                                            | Only existing tokens and primitives are used                                                                                                                                                                                                                                                              |
| Complete independence from LearningWar                                                  | No LearningWar or habit content in the plan, lessons or mentor                                                                                                                                                                                                                                            |

## 3. What was built

### 3.1 Skill graph (`lib/learning/curriculum/skills.ts`)

Version `skills.2026-12-19.1`: **41 reviewed skills**.

| Group              | Count | Examples                                                                                                                                                                                                                                       |
| ------------------ | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Universal AI       | 16    | `ai.limits` (Day 1), `ai.how-llms-work`, `ai.prompt-structure`, `ai.verify-claims`, `ai.human-oversight`, `ai.research-with-sources`, `ai.bias-fairness`, `ai.disclosure`, `ai.personal-policy`, `ai.measure-value`                            |
| Data               | 2     | `data.confidentiality`, `data.spreadsheet-basics`                                                                                                                                                                                              |
| Marketing          | 20    | `mkt.marketing-fundamentals`, `mkt.brand-safety`, `mkt.brand-voice`, `mkt.audience-research`, `mkt.campaign-brief`, `mkt.content-workflow`, `mkt.copy-testing`, `mkt.personalization-privacy`, `mkt.ai-guidelines`, `mkt.automate-reporting` … |
| No-code automation | 3     | `auto.identify-repetitive-work`, `auto.map-a-workflow`, `auto.triggers-actions`                                                                                                                                                                |

Every skill carries:

- a stable ID and level;
- objectives;
- prerequisites;
- learn, practice and review minutes;
- `requiresCoding` (false for all 41);
- a safety flag with guidance;
- a practice activity and an assessment check;
- completion criteria;
- resources. Resources are only links to lessons written in this repository; there are no external links.

**Essential skills** are in every plan and can never be skipped:

- `data.confidentiality`;
- `ai.verify-claims`;
- `ai.human-oversight`;
- for marketing, also `mkt.brand-safety`.

**Validation** (`graph.ts → validateSkillGraph`) checks:

- unique IDs;
- no cycles (it reports the cycle path);
- no missing prerequisites;
- no non-coding skill that depends on a coding skill;
- every lesson reference exists;
- every catalog skill is covered;
- positive durations.

### 3.2 Templates (`lib/learning/curriculum/templates.ts`)

Versioned per template (for example `ai-for-marketing.6m.tpl.1`). Every template has exactly one month per plan month, and each month has:

- a milestone and an objective;
- core and elective skills;
- a project (or the capstone in the final month);
- measurable completion criteria.

| Template                    | Months                                                                                     | Skills | Projects (minutes)                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------- |
| AI From Zero, 3 months      | 1 Use AI safely · 2 Get useful results · 3 Make AI part of your work                       | 16     | Safe-use checklist (30) · Verified summary (30) · Capstone: personal AI use policy and workflow (90) |
| AI for Marketing, 3 months  | Use AI safely in marketing · Prompt and brief with AI · Capstone                           | 14     | Campaign brief (60) · Capstone: AI campaign playbook (120)                                           |
| AI for Marketing, 6 months  | + AI for research and insight · Create campaigns and content · Measure and report          | 23     | + Customer insights (60) · Content calendar (75) · Performance report (60) · Capstone (150)          |
| AI for Marketing, 9 months  | + Launch across channels · Test and improve · Automate one reporting task (no code)        | 30     | + Channel launch, Copy test readout, Automated weekly report · Capstone (180)                        |
| AI for Marketing, 12 months | + Responsible creative and personalization · Find work worth automating · Lead AI adoption | 39     | + Competitor pack, Team AI guidelines · Capstone (240)                                               |

**Longer plans add real skills and projects, not filler.** A unit test checks that each longer marketing template keeps every skill of the shorter one, adds at least three more skills and at least one more project, and never repeats a milestone.

AI From Zero stays a 3-month track: longer AI From Zero durations are not offered and remain future work, as approved.

**Template validation** checks:

- the month count matches the duration;
- the version prefix matches;
- exactly one capstone, in the final month;
- every prerequisite is taught in the same month or earlier;
- no coding skill on a no-code track;
- no core skill depends on an elective;
- every essential skill is core in month 1;
- every project's skills are present;
- every track outcome maps to a skill.

### 3.3 Engine (`lib/learning/curriculum/engine.ts`)

Version `engine.2026-12-19.1`. The engine is pure: no clock, randomness, network or AI. Its inputs are:

- track and profession;
- role and objective;
- chosen outcomes;
- placement;
- coding preference;
- duration;
- daily minutes and study days;
- start date and time zone;
- scope (`full` or `core`).

**How it works:**

1. **Selection.** It takes the template's skills (core only when scope is `core`), plus all essentials. Electives dropped by a `core` plan are listed as left out, with a reason.

2. **Treatment by placement.**

   | Placement                                                                     | Treatment                                                   |
   | ----------------------------------------------------------------------------- | ----------------------------------------------------------- |
   | `skip`                                                                        | 10-minute refresher (essential skills get a review instead) |
   | `review`                                                                      | Shorter review lesson plus practice                         |
   | `learn`                                                                       | Full lesson plus practice                                   |
   | Not measured: a prerequisite of a skipped skill                               | Review (inferred, 03 §3.6)                                  |
   | Not measured: foundation-level and non-essential, for an intermediate starter | Review                                                      |
   | Not measured: otherwise                                                       | Full lesson plus practice                                   |

3. **Ordering.** Within each month the order is topological. Ties go to essentials first, then the learner's goal skills (from their chosen outcomes and objective), then template order.

4. **Day-by-day scheduling.** Months follow calendar month boundaries from the start date. Each study day has a capacity of daily minutes − 5, because a 5-minute reflection is always reserved.
   - Spaced reviews come at +2, +7, +21 and +60 days after a skill's practice. One 5-minute slot covers two skills, and a review becomes urgent 3 days after it's due.
   - Then lessons, practice and projects, paced evenly across the month.
   - Long units split into parts of at least 10 minutes.
   - Every month ends with a 10-minute milestone check.
   - Days without tasks are buffer days.

5. **Capacity is a hard limit.** No day's required tasks exceed the learner's daily minutes. A property test checks this across 150 combinations of track, duration, daily minutes and study days.

6. **Fit.** Status is `fits` (≤ 90% of available time), `full` or `reduced` (a core plan). If the plan can't be placed, the engine returns **no fit** with options. Each option is verified by generating it:
   - a focused (core) plan;
   - the next daily-minutes setting that fits;
   - additional study days;
   - a longer duration.

7. **Explanations.** Each skill gets reasons:
   - "Required safety topic: every plan includes it."
   - the placement outcome (for example "Shortened: you showed you know …");
   - "Supports your goal: …";
   - "Needed before …";
   - "Core skill for month N" or "included because your plan has room".

8. **Versions.** Every plan carries `{engine, template, skillGraph, lessons, catalog, assessment{blueprint, bank}}`, so it can be reproduced.

Calendar math (`dates.ts`) uses date-only arithmetic in UTC, so daylight-saving changes, month ends and leap years never skip or repeat a day. "Today" is computed in the learner's time zone. The start date must be from today to 90 days ahead in that zone; the server allows one day of grace for date-line differences.

### 3.4 Secure placement handoff (`lib/learning/assessment/handoff.server.ts`)

- `POST /api/assessments/score` now returns `{ placement, handoff }`. The handoff is an **HMAC-SHA256-signed token** over the verified placement: track, blueprint and bank versions, profile, starting level, per-skill placement, issued-at and expiry. It's valid for **2 hours**, with 60 seconds of clock skew allowed.
- `POST /api/plans/preview` takes `{ handoff, profile, plan settings }`. It accepts **no scores or placements from the browser**. It verifies the token and then generates the plan from the token's placement.
- Rejected:

  | Problem                                   | Response                   |
  | ----------------------------------------- | -------------------------- |
  | Tampered or malformed token               | 400 `INVALID_HANDOFF`      |
  | Expired                                   | 410 `HANDOFF_EXPIRED`      |
  | Bank or blueprint changed since the check | 409 `HANDOFF_INCOMPATIBLE` |
  | Track or profile differs from the request | 409 `HANDOFF_MISMATCH`     |
  | A safety skill marked `skip`              | 400 `INVALID_HANDOFF`      |

- Strict request parsing: exact keys only (a `placement` or score field is rejected), a 6 KB body limit, a JSON content-type check, and rate limiting (60 per 10 minutes). There is no origin check: the route uses no cookies or credentials, so there's nothing for a cross-site request to abuse. Cookie sessions in Phase 2 add one (§10.2).
- The secret is `ASSESSMENT_HANDOFF_SECRET` (at least 32 characters, server-only). If it's unset, local and preview runs use a per-process random key. **In Vercel production the routes return 503 `NOT_CONFIGURED`** instead of running with a weak key.
- Nothing is written to a database. The preview stays limited to the browser session, as in 01B.

### 3.5 Plan preview UI (`components/Learning/onboarding/PlanPreview.tsx`)

The placement summary's "coming next phase" message is gone. In its place:

- a note that this is an unsaved preview, built on the server without AI;
- an accent **Generate my plan** button.

The plan view contains:

- **Badges:** Unsaved preview, fit status, scope.
- **A summary card:** dates, total and weekly hours, and the time-fit message.
- **An outline note:** "Tasks marked _Outline_ have a title and goal, but the lesson isn't written yet."
- **Objectives:** each goal with the skills that serve it.
- **Timeline:** one row per month, with dates and hours.
- **Month by month:** expandable months (month 1 open), each with its objective, completion criteria and expandable weeks (week 1 open). Each week has its weekly objective and dated days with tasks, minutes and a content badge: _Written lesson_, _Outline: lesson not written yet_ or _Self-guided_. Buffer days are marked.
- **Projects:** brief, a line tailoring it to the learner's profession, deliverables, month and minutes.
- **Why each skill is in your plan:** treatment, safety badge and reasons, plus skills left out and why.
- **Learning resources:** links only to written lessons.
- **How you'll know you've finished:** per-month completion criteria.
- **Change your schedule and regenerate:** duration, minutes, days, start date and time zone. The placement is reused.
- **Footer:** versions; Back to your placement, Retake, Start over.

The no-fit view shows the needed and available hours and the options, each with a **Use this** button.

Accessibility:

- every month and week uses native `<details>`, so it works with the keyboard and screen readers;
- focus moves to the plan heading;
- the smoke suite's accessibility checks (one `h1` and `main`, `lang`, every input labelled, every link and button named) pass at 390 px and 1440 px;
- there is no horizontal overflow.

The plan view doesn't import lesson text, so lessons aren't shipped in client bundles. A scan confirmed this (§7).

### 3.6 Shared rate-limit store (`lib/security/rateLimitStore.ts`)

- An async `SharedRateLimiter` interface with two stores:
  - **memory** (default);
  - **Redis over REST**, using the Upstash protocol, which any compatible provider supports. Its pipeline is `SET NX PX`, `INCR`, `PTTL`, and keys are SHA-256 hashed (`rl:<name>:<hash>`), so no raw IP addresses are stored.
- Redis turns on only when both `RATE_LIMIT_REDIS_REST_URL` (https) and `RATE_LIMIT_REDIS_REST_TOKEN` are set. If Redis errors, the limiter falls back to memory instead of failing open with no limit.
- Now used by:
  - assessment issue and score (30 per 10 minutes);
  - plan preview (60 per 10 minutes);
  - AI Mentor (5 per minute and 30 per hour).

### 3.7 Content

| Lesson                                              | Skill                        | Route                                           |
| --------------------------------------------------- | ---------------------------- | ----------------------------------------------- |
| Day 1: What AI Can and Cannot Do (existing)         | `ai.limits`                  | `/learn/ai-from-zero/day-1`                     |
| How generative AI produces answers                  | `ai.how-llms-work`           | `/lessons/afz-how-ai-answers`                   |
| Protect confidential information                    | `data.confidentiality`       | `/lessons/afz-protect-confidential-information` |
| Verify AI-generated claims                          | `ai.verify-claims`           | `/lessons/afz-verify-ai-claims`                 |
| Keep a person responsible for AI-assisted decisions | `ai.human-oversight`         | `/lessons/afz-keep-a-person-responsible`        |
| Structure a clear prompt                            | `ai.prompt-structure`        | `/lessons/afz-structure-a-prompt`               |
| Marketing fundamentals for working with AI          | `mkt.marketing-fundamentals` | `/lessons/mkt-marketing-fundamentals-for-ai`    |
| Brand safety, claims and disclosure                 | `mkt.brand-safety`           | `/lessons/mkt-brand-safety`                     |

- Each new lesson has an objective, explanation, worked example, exercise (`#exercise`, which practice tasks link to), a quick self-check and completion criteria.
- The pages are static, `noindex`, and marked as a preview.
- Day 1 now links "Next in module one" to the first new lesson, and the AI From Zero lessons link through the module in order.
- AI for Marketing's catalog status moves from "assessment only" to **preview**, with "Read the first lesson".
- **No external resources or links were invented**; a unit test enforces this.
- All examples use invented names and data.

## 4. Curriculum examples

These are real engine output (start Monday 2027-01-04, Europe/Belgrade, beginner placement unless noted).

**A. AI From Zero, 3 months, 30 min × Mon/Wed/Fri: fits.**

- 16.4 h required of 19.5 h available; 16 skills; 3 projects.

| Month | Milestone                 | Minutes | Skills                                                                                                             |
| ----- | ------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| 1     | Use AI safely             | 325     | ai.limits, data.confidentiality, ai.verify-claims, ai.human-oversight, ai.how-llms-work, ai.prompt-structure       |
| 2     | Get useful results        | 320     | ai.context-and-examples, ai.everyday-tasks, ai.iterate, ai.summarize-faithfully, ai.bias-fairness, ai.choose-tools |
| 3     | Make AI part of your work | 340     | ai.disclosure, ai.personal-policy, ai.research-with-sources, ai.measure-value + capstone                           |

Week 1 ("By the end of this week you can distinguish drafting help from trustworthy evidence …"):

| Date      | Tasks                                                                                                             |
| --------- | ----------------------------------------------------------------------------------------------------------------- |
| Mon 4 Jan | Learn: What AI can and cannot do (10, written: Day 1) · Reflection (5)                                            |
| Wed 6 Jan | Practice: What AI can and cannot do (10) · Learn: Protect confidential information (15, written) · Reflection (5) |
| Fri 8 Jan | Practice: Protect confidential information (15) · Spaced review (5) · Reflection (5)                              |

**B. AI for Marketing, 6 months, 30 min × 5 days, intermediate (prompt structure `skip`, AI limits `review`): fits.**

- 32.8 h of 65 h; 23 skills.
- What AI can and cannot do becomes "Review" (5 min) instead of a full lesson.
- Months: Use AI safely in marketing (350 min) → Prompt and brief with AI (265) → AI for research and insight (335) → Create campaigns and content (390) → Measure and report (310) → Capstone (315).

**C. AI for Marketing, 3 months, 30 min × Mon/Wed/Fri: doesn't fit.**

- The message: about 18 h needed, about 20 h available in total. Lessons build on each other and reviews need spacing, so some days would be overloaded.
- Options offered, each verified: _Study 45 minutes a day_ · _Add Tuesday_ · _Make it a 6-month plan_.

**D. AI for Marketing, 12 months, 30 min × Mon/Wed/Fri: fits.**

- 57.5 h of 78.5 h; 39 skills; 8 projects including a 240-minute capstone.
- Months 9–11 cover no-code automation and leading AI adoption.

Plan sizes: about 40 KB (3 months) to about 140 KB (12 months) of JSON. Weekly peak load stays within the learner's weekly minutes. Typical weeks are 85–125 minutes at 30 × 5.

## 5. Files

**New:**

| Area            | Files                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------ |
| Curriculum      | `lib/learning/curriculum/{types,skills,templates,dates,graph,engine,validate,service.server}.ts`                   |
| Content         | `lib/learning/content/lessons.ts`, `app/(marketing)/lessons/[lesson]/page.tsx`                                     |
| Handoff and API | `lib/learning/assessment/handoff.server.ts`, `app/api/plans/preview/route.ts`                                      |
| Rate limits     | `lib/security/rateLimitStore.ts`                                                                                   |
| UI              | `components/Learning/onboarding/PlanPreview.tsx`                                                                   |
| Tests           | `tests/unit/curriculum.test.ts` (25), `tests/unit/plan-handoff.test.ts` (11), `tests/smoke/curriculum.spec.ts` (3) |

**Modified:**

- **Assessment:**
  - `app/api/assessments/{issue,score}/route.ts`: shared limiter; score returns the handoff;
  - `lib/learning/assessment/{types,http.server}.ts`.
- **Onboarding:**
  - `components/Learning/onboarding/{StartWizard,AssessmentRunner,PlacementSummary,ProfileSteps}.tsx`: plan phase, time zone, Generate;
  - `lib/learning/onboarding/answers.ts`: `timeZone`.
- **Catalog:**
  - `lib/learning/catalog/tracks.ts`: AI for Marketing is a preview;
  - `lib/learning/catalog/reference.ts`: catalog version `2026-12-19.1`.
- **Day 1:** `pages/learn/ai-from-zero/day-1.tsx` (next-lesson link).
- **AI Mentor:** `pages/api/answerByAi.ts`, `components/OpenAI/index.tsx`, `components/MentorAI/index.tsx`.
- **Tests:** `tests/unit/{catalog,assessment,assessment-routes}.test.ts`, `tests/smoke/onboarding.spec.ts`.

## 6. Screenshots

In [`screenshots/phase-01c/`](./screenshots/phase-01c/):

| File                   | Shows                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `maya-1440-1-plan.png` | Maya (marketing manager), 6-month plan at 1440 px: summary, timeline, months, projects, explanations |
| `maya-390-1-plan.png`  | The same plan at 390 px                                                                              |
| `no-fit-1440.png`      | The no-fit view with its option                                                                      |
| `lesson-390.png`       | "Protect confidential information" lesson at 390 px                                                  |

The full-page lesson capture shows the fixed site header partway down the page. That's how Playwright stitches full-page screenshots, not a layout bug.

## 7. Test results

| Check                                            | Result                                                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `yarn typecheck`                                 | ✅ clean                                                                                                           |
| `yarn test` (Vitest)                             | ✅ **168/168** in 13 files (01B: 132)                                                                              |
| `yarn lint`                                      | ✅ 0 errors; 78 warnings, all pre-existing, none in new files                                                      |
| `yarn build`                                     | ✅ 218 pages; `/api/plans/preview` and `/start` are dynamic; 7 lesson pages are static                             |
| `yarn test:smoke` (Playwright, production build) | ✅ **94/94** (01B: 89)                                                                                             |
| Client-bundle scan of `.next/static`             | ✅ No `ASSESSMENT_HANDOFF_SECRET`, `RATE_LIMIT_REDIS`, the handoff signing prefix, answer keys or lesson body text |

**Coverage of the brief's test list:**

| Required                                  | Where                                                                                                                                                                                           |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All durations (AFZ 3; Marketing 3/6/9/12) | `curriculum.test.ts` "generates a plan for every supported duration"; smoke E1 (6 months), E8 (AFZ 3)                                                                                           |
| Beginner and intermediate                 | "shortens what the placement shows the learner knows"                                                                                                                                           |
| Determinism                               | "same input always gives the same plan" (deep equality)                                                                                                                                         |
| Dependency ordering                       | "schedules every hard prerequisite before the skills that need it"                                                                                                                              |
| Capacity                                  | Property test over 150 combinations (track × duration × 6 daily-minute settings × 5 day patterns); no day over daily minutes                                                                    |
| Time zones and date boundaries            | Date-line "today", strict zone validation, daylight-saving, month ends, leap years, start-date window with grace                                                                                |
| Safety                                    | "always includes the essential safety, confidentiality and verification skills", including when placed `skip`; a handoff with safety `skip` is rejected                                         |
| Non-coding restrictions                   | "never schedules coding skills on a no-code track, whatever the learner's preference"; graph and template coding validation                                                                     |
| Invalid and tampered results              | `plan-handoff.test.ts`: tampered payload or signature, expired, wrong version, wrong track or profile, missing secret in production, extra keys, client-sent scores ignored                     |
| No fit                                    | "refuses to cram … every option really fits"; smoke E1b clicks an option                                                                                                                        |
| Regeneration                              | Unit: new schedule, same placement; smoke E1: revise to 1 hour/day → regenerated                                                                                                                |
| Responsive layouts                        | Smoke at 390 and 1440 px with overflow checks                                                                                                                                                   |
| Accessibility                             | Accessibility helper (landmarks, single `h1`, labels, accessible names) on the plan and no-fit views; lesson heading structure; keyboard-reachable `<details>`. No axe-core in the project yet. |
| Regressions                               | All 01A and 01B unit and smoke tests still pass                                                                                                                                                 |

## 8. Content readiness

| Content                      | State                                                                                                                                                          |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI From Zero Day 1           | Existing preview, now part of module one                                                                                                                       |
| 7 new lessons (§3.7)         | **Written, awaiting owner review.** Status `preview`.                                                                                                          |
| Remaining 33 skills' lessons | **Outlines only:** objectives, practice and completion criteria are defined, but there's no lesson text. The UI labels them "Outline: lesson not written yet". |
| Projects and capstones       | Fully specified briefs, deliverables and completion criteria                                                                                                   |
| External resources           | None. No links were invented; adding vetted resources is an owner decision.                                                                                    |

## 9. Known limitations

| Limitation                                                                   | Notes                                                                                                                                               |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| The handoff isn't bound to an account                                        | It proves the server scored the placement, not who took it. That's acceptable while nothing is saved. Phase 2 binds placements to the session user. |
| Without `ASSESSMENT_HANDOFF_SECRET`, local and preview use a per-process key | Tokens break across server instances or restarts ("couldn't be verified", retake). Production refuses to run without the secret.                    |
| Rate limits are per instance until Redis is configured                       | Same as 01B; the store is ready (§3.6).                                                                                                             |
| Check-ins are self-assessed                                                  | The quick checks and completion criteria aren't graded; grading needs persistence.                                                                  |
| No persistence, PDF or calendar export                                       | Out of scope; Phase 2 and later.                                                                                                                    |
| Time-zone list                                                               | Uses the browser's supported zones when available, otherwise a short common list.                                                                   |
| Prerequisite inference is one level                                          | An unmeasured prerequisite of a skipped skill becomes a review; deeper inference is deliberately conservative.                                      |
| No-fit wording                                                               | When total hours look sufficient but ordering prevents a fit, the message explains this (fixed in this phase after review of example C).            |

## 10. Security status

### 10.1 Database readiness gate: still blocked

Unchanged from [13 §9.1](./13-phase-01b-implementation-report.md#91-database-readiness-gate-still-blocked). It needs:

- the output of `docs/slavo-3.0/sql/readiness-inventory.sql`;
- a staging or disposable Supabase project.

Until the gate passes, **no curriculum, placement or progress is persisted**, and this phase stores nothing.

**Priority order once access exists:**

1. Staging project.
2. Cross-account tests ([13 §9.2](./13-phase-01b-implementation-report.md#92-owner-only-access-test-plan-two-accounts)).
3. RLS policies and grants: revoke `anon` writes on Porch, comments and sources; remove columns holding emails and like lists; owner-only profile reads.

### 10.2 Cookie-session migration (prepared for Phase 2)

`@supabase/ssr` is approved but not installed. The plan in [13 §9.3](./13-phase-01b-implementation-report.md#93-server-side-session-architecture-future-workspace) stands:

- HTTP-only cookie sessions;
- middleware on `/app/*` and `/start`;
- per-request clients so that RLS enforces ownership;
- bearer routes kept during the transition;
- an origin check or CSRF token on cookie-authenticated mutations.

The plan handoff fits this: in Phase 2 the score route will save the placement for the session user, and the plan route will load it by user instead of a token.

### 10.3 Shared rate limit

Ready (§3.6). It turns on when `RATE_LIMIT_REDIS_REST_URL` and `RATE_LIMIT_REDIS_REST_TOKEN` are set on Vercel.

### 10.4 Subscription expiry job

**Not activated.** There is no `vercel.json` cron, and nothing in this phase schedules it. It stays off until Stripe renewal (`invoice.paid`) and existing subscription dates are verified ([13 §9.4](./13-phase-01b-implementation-report.md#94-stripe-test-mode-verification-not-executed)).

### 10.5 Secrets

All secrets stay server-only:

- `SUPABASE_SERVICE_ROLE_KEY`;
- Stripe, OpenAI, Mailchimp and Resend;
- `ASSESSMENT_HANDOFF_SECRET`;
- `RATE_LIMIT_*`.

No `.env` values were read into output or committed.

## 11. Owner actions

1. **Set `ASSESSMENT_HANDOFF_SECRET`** on Vercel (preview and production): a random string of at least 32 characters, for example `openssl rand -base64 48`. Without it, production plan previews return "not configured".
2. Optional: **`RATE_LIMIT_REDIS_REST_URL` and `RATE_LIMIT_REDIS_REST_TOKEN`** (Upstash or any compatible REST Redis) for shared rate limits.
3. **Run `readiness-inventory.sql`** and share the output, then **create a staging Supabase project**.
4. **Review the content:**
   - the 7 lessons in `lib/learning/content/lessons.ts`;
   - the 41 skills and 5 templates;
   - the 33 assessment questions (from 01B).
5. Decide whether to add vetted external resources, and which ones.
6. The Phase 01A configuration items are still open: Stripe events, the Supabase redirect allow-list, `CRON_SECRET`, and the service role key on Vercel.

## 12. Manual QA checklist

- [ ] `/start?track=ai-for-marketing`: complete onboarding (pick a time zone), take the check, press **Generate my plan**. The plan appears with "Unsaved preview".
- [ ] Expand months and weeks with the keyboard (Tab, Enter or Space).
- [ ] Day 1 and the safety lessons open from plan tasks. Other tasks show "Outline: lesson not written yet".
- [ ] Choose 3 months, 15 minutes, Mon/Wed/Fri → no-fit view; **Use this** → a plan.
- [ ] **Change your schedule** → regenerate without retaking the check.
- [ ] Wait more than 2 hours (or restart the local server without the secret) → regenerate → asks you to retake.
- [ ] AI From Zero: 3 months only; capstone in month 3.
- [ ] `/lessons/*`: each lesson reads well at mobile width; Day 1 → "Next in module one".
- [ ] AI Mentor: the name shows as "AI Mentor"; answers are professional, with no habit-coaching language.

## 13. Exact next phase: Phase 2 — Database gate, cookie sessions and saved plans

**Prerequisite:** the readiness gate passes (§10.1). Without staging access, Phase 2 can't start.

**In scope:**

1. **Gate:**
   - inventory review;
   - additive, reviewed RLS and grant migrations, on staging first;
   - the cross-account Playwright suite (`E2E_USER_A/B`);
   - the production migration only after explicit approval.
2. **Cookie sessions** with `@supabase/ssr` (§10.2), plus middleware for `/app/*` and `/start`.
3. **Persistence (06):**
   - tables `learner_profiles`, `placements`, `plans`, `plan_tasks`, `task_completions`, `reflections`;
   - owner-only RLS;
   - plans store their versions;
   - the placement is saved server-side, replacing the handoff for signed-in learners.
4. **Workspace:** `/app/today`, `/app/plan`, task completion, reflections, rescheduling missed days with the same engine.
5. **Content:** complete AI From Zero months 2–3 and AI for Marketing month 1 (owner-reviewed), replacing outlines.

**Out of scope:**

- new tracks;
- AI-generated curriculum;
- paid AI for planning;
- the subscription expiry job until Stripe is verified;
- production deployment without approval.

**If the gate is still blocked when this review ends**, the work that needs no database is the rest of [09 Phase 1](./09-delivery-plan.md#phase-1--end-to-end-slice-session-preview), as a **Phase 01D**:

- writing AI From Zero lessons for months 2–3 and the rest of marketing month 1;
- a PDF roadmap from the in-memory plan;
- a session-only `/app/today` view of the current plan.

Persistence stays out until the gate passes.

Phase 01C is complete and stopped here for review.
