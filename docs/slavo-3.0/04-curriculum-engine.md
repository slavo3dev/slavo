# 04 — Curriculum Engine

> **Implementation status (Phase 01C, 2026-12-19):** implemented in `lib/learning/curriculum/` for AI From Zero (3 months) and AI for Marketing (3, 6, 9 and 12 months), as an unsaved preview generated on the server.
> - Skill graph v1: 41 skills.
> - Versioned templates.
> - A pure, deterministic engine with capacity fit, no-fit options, spaced reviews (+2, +7, +21, +60 days), daily reflection and explanations.
>
>
> **Phase 01D (2026-12-20):** microlearning sessions of 12, 24 or 45 minutes per study day (`sessionMinutes`), with Learn → Practice → Recall → Reflect.
> - Micro rules: reflection = the reflect allocation, review slot = the recall allocation, smallest part 3 minutes.
> - Legacy `dailyMinutes` plans keep their exact schedules.
> - Session assembly, the Today preview and the **PDF roadmap** are built. See [16](./16-phase-01d-implementation-report.md) and [15](./15-mobile-and-microlearning-architecture.md).
>
> **Phase 02A (2026-12-21), `engine.2026-12-21.1`, microlearning plans only:**
> - A split lesson is cut only **between sections**, so each part's content equals its minutes.
> - The next activity is the first **prerequisite-ready** one, not strictly the queue head.
> - A day below half its capacity takes ready work early, after due reviews (never the month's check-in, never filler or repeats).
> - Projects can wait (`after: { skillId, days }`), with a fallback to the month's last 5 study days. A **sessions-only** project, such as AI From Zero's two-week value log, is left out when the plan fits only without it.
> - Legacy `dailyMinutes` plans are unchanged (fingerprints pinned). See [17 §8](./17-phase-02a-database-readiness-report.md#8-independent-improvements).
>
> **Phase 02B.2 Part B (2026-12-26):** saved plans and mastery-based progression (`lib/learning/progression/`, §5 and §8a) on the local stack; the engine is unchanged. See [21](./21-phase-02b2-part-b-implementation-report.md).
>
> Not yet built: re-planning after missed days, catch-up sessions and milestone assessments. See [14](./14-phase-01c-implementation-report.md); differences from this spec are in [14 §3.3](./14-phase-01c-implementation-report.md#33-engine-liblearningcurriculumenginets) and [14 §9](./14-phase-01c-implementation-report.md#9-known-limitations).

## 1. Purpose

The curriculum engine turns a **learner profile** and an **assessment placement** into a **personal, dated plan**, using one shared catalog for every academy. Its output contains everything the 3.0 scope requires:

| Required element | Where it comes from |
|---|---|
| Learning objectives | Track template + selected skills' outcomes |
| Monthly milestones | Template milestones, fitted to duration |
| Weekly objectives | Skills scheduled in that week |
| Daily learning tasks | Lessons, exercises and reviews sized to daily minutes |
| Practical exercises | Each skill's exercises (profession variant when available) |
| Verified learning resources | Resources linked to skills with a current verification |
| Profession-specific projects | Project templates matching profession + track |
| Assessments | Milestone checks reusing the assessment engine's item bank |
| Daily reflection | A recurring task on every learning day |
| Final capstone project | The track's capstone template, profession variant. AI From Zero (template `tpl.3`, Phase 02C): a reusable AI-assisted workflow for one recurring task linked to the learner's goal, run three times under a one-page personal AI policy, with a keep, change or stop decision; acceptance criteria in [23a §6](./content-review/23a-educational-content-review.md#6-milestone-and-capstone-acceptance-criteria) |
| Downloadable PDF roadmap | Rendered from the plan version (§10) |

## 2. Building blocks (catalog)

### 2.1 Skills

A **skill** is the smallest unit the engine plans around. It has an observable outcome, like the 2.0 `LearningOutcome`.

| Field | Example |
|---|---|
| `id` | `ai.verify-claims` |
| `title` | Verify AI-generated claims |
| `outcome` | Checks every factual claim in an AI draft against an original source before use |
| `success_criterion` | In 3 scenarios, chooses the correct verification step |
| `scope` | `universal` · `profession` · `technical` · `non_technical` |
| `professions` | `*` or a list |
| `requires_coding` | `false` |
| `estimated_minutes` | Learn 15 · practice 20 · review 10 |
| `tags` | `ai-literacy`, `safety` |

**Module types** required by the scope map to `scope`:

| Module type | `scope` | Example |
|---|---|---|
| Universal | `universal` | AI limits, prompting, confidentiality, study planning, reflection |
| Profession-specific | `profession` | AI for campaign briefs (marketing); variance commentary (finance) |
| Technical | `technical` | JavaScript functions; REST APIs; Python for data |
| Non-technical | `non_technical` | Process mapping; stakeholder communication; tool selection |

### 2.2 Dependency graph

Skills form a **directed acyclic graph**: `A → B` means A must come before B.

- Edges are `hard` (B can't start until A is done or placed `skip`/`review`) or `soft` (prefer A first; B may start in the same week).
- One global graph spans all academies. Universal skills (e.g. `ai.limits`, `ai.verify-claims`, `data.confidentiality`) are shared roots, so AI for Sales and AI for HR reuse them instead of duplicating them.
- The catalog build **fails** if the graph has a cycle, or if a non-coding track's skill depends on a `requires_coding` skill through a hard edge.

```
ai.limits ──► ai.verify-claims ──► ai.prompt-structure ──► ai.context-and-examples ──► mkt.campaign-brief-with-ai
    │                                     │                                                    │
    └──► data.confidentiality ────────────┴──► auto.map-a-workflow ──► auto.triggers-actions ──┴──► capstone.marketing
```

### 2.3 Lessons, exercises, projects

- **Lessons** teach one skill. A lesson may have profession **variants** (same skill, different examples). The engine picks the learner's profession variant, falling back to the generic one.
- **Exercises** follow the Day 1 pattern: a scenario, explicit criteria and deterministic feedback where possible. Open-ended exercises use a rubric checklist the learner self-assesses against, and they're labeled self-assessed.
- **Projects** span several skills and have milestones. Each track has 1–3 profession-specific project templates and one **capstone** template.

### 2.4 Curriculum templates

A **template** per track defines the skeleton. The engine fills it.

| Field | Example (AI for Marketing) |
|---|---|
| `track` | `ai-for-marketing` |
| `target_skills` | Skills a graduate should have (the graph pulls in prerequisites) |
| `required_modules` | `ai-from-zero-foundations` (universal), `marketing-ai-core` |
| `elective_pools` | `content`, `analytics`, `automation`: chosen by desired outcomes |
| `milestones` | Ordered list: "Use AI safely", "Ship an AI-assisted campaign brief", "Automate one reporting task", "Capstone" |
| `projects` | `mkt.project.content-calendar`, `mkt.project.competitor-research` |
| `capstone` | `mkt.capstone.ai-campaign-playbook` |
| `duration_support` | `{3: core only, 6: core + 1 elective pool, 9: core + 2, 12: core + all}` |
| `session_shape` | Learn 25% · Practice 40% · Build 25% · Reflect 10% (from 2.0 methodology) |

## 3. Inputs

| Input | Source |
|---|---|
| Profile | [03 §2.2](./03-onboarding-and-assessment-engine.md#22-fields) |
| Placement | Per-skill `skip` / `review` / `learn` from [03 §3.6](./03-onboarding-and-assessment-engine.md#36-scoring-and-placement) |
| Template | Track template (pinned version) |
| Catalog | Skills, graph, lessons, exercises, projects, resources (pinned versions) |
| Start date, time zone | Learner choice; default next learning day |

## 4. Generation algorithm

All steps are deterministic. The same inputs and versions always produce the same plan.

1. **Select target skills.** Template target skills + required modules, plus the elective pools that match `desired_outcomes`, up to what `duration_support` allows.
2. **Close over prerequisites.** Add every hard prerequisite from the graph.
3. **Apply the coding gate.** Remove `requires_coding` skills unless the track and `coding_preference` allow them ([03 §3.4](./03-onboarding-and-assessment-engine.md#34-the-coding-gate)). Where a skill has a no-code alternative (e.g. `auto.build-api-integration` → `auto.build-no-code-integration`), substitute it.
4. **Apply placement.** `skip` → replace the skill's lessons with one review task. `review` → shortened lesson + practice. `learn` → full.
5. **Order.** Topologically sort by hard edges. Break ties by template priority, then soft edges, then skill ID (for stability).
6. **Estimate effort.** Sum minutes per skill (learn + practice + build share), plus projects, milestone assessments, reflections (5 min per learning day) and spaced reviews (§5).
7. **Fit to time** (§6). Compare total effort with capacity `weekly_minutes × weeks`.
8. **Lay out months.** Split the ordered skills into months so each month ends on a template milestone. Milestones may not split a hard-dependency chain across a month boundary without the prerequisite in the earlier month.
9. **Lay out weeks.** Within a month, group skills into weeks under weekly capacity. Each week gets a **weekly objective**: "By Friday you can…", from the outcomes of that week's skills.
10. **Lay out days.** Fill each learning day (`weekly_days`, `preferred_days`) up to `daily_minutes`, following the session shape. Every learning day includes a **reflection** task. A task never exceeds the day's minutes. Long lessons are split into parts.
11. **Insert projects and assessments.** Project milestones go in the final week of the months that cover their skills. A **milestone assessment** (3–5 items from the bank, same scoring) goes at the end of each month. The **capstone** takes the final 2–4 weeks, depending on duration.
12. **Attach resources.** Up to 3 verified resources per skill, preferring the learner's profession, then the existing Slavo blog, then external sources.
13. **Produce explanations.** For every skill, record *why* it's in the plan ("prerequisite of X", "you chose 'automated reporting'", "assessment: review").
14. **Save a plan version** with all pinned versions and the explanation.

## 5. Spaced review

Retention is separate from completion (2.0 methodology). For each skill placed `learn` or `review`, schedule review tasks at **+2 days, +7 days, +21 days and +60 days** after its practice task, if they fall within the plan. Reviews are short (5–10 min) active-recall prompts. They use the 2.0 `ReviewSchedule` contract.

**Built in Phase 02B.2 Part B, for saved plans ([21](./21-phase-02b2-part-b-implementation-report.md); design [20 §7](./20-mastery-learning-design.md#7-spaced-repetition-the-evaluation)):** the pure progression layer (`lib/learning/progression/`) reserves a recall slot at the start of each study day after the first and fills it from the learner's verified record: the last completed lesson first, then safety skills, then the most overdue reviews, on a **1, 3, 7, 14, 30-day** ladder that moves up one step on a recalled review and back one on a not-recalled one, counted from the day the session was actually done. **One difference from the design:** the engine was not changed (no `ENGINE_VERSION` bump), so plans still contain the planned +2/+7/+21/+60 review tasks and the PDF shows them. Composition ignores those tasks for saved plans; the ladder decides what's due. Legacy minutes-per-day plans are unchanged.

## 6. Fitting the plan to time

| Situation | Engine behavior | Learner sees |
|---|---|---|
| Effort ≤ 90% of capacity | Fits. Spare time goes to optional "go deeper" tasks. | Plan |
| 90–110% | Fits tightly. Optional tasks are dropped. | Plan + "This plan is full" note |
| 110–150% | Drops elective pools in reverse priority until it fits | Plan + list of what was left out and how to add it back |
| > 150% after electives are removed | Does **not** silently cram | Choice: extend duration, increase daily minutes or days, or narrow outcomes. Show the minimum duration that fits the core. |

Hard minimums: no learning day shorter than 15 minutes; no week without at least one rest day unless `weekly_days = 7` was chosen explicitly.

Approximate capacity, for orientation:

| Duration | 30 min × 5 days | 60 min × 5 days | 90 min × 6 days |
|---|---|---|---|
| 3 months (13 wks) | 32 h | 65 h | 117 h |
| 6 months (26 wks) | 65 h | 130 h | 234 h |
| 9 months (39 wks) | 97 h | 195 h | 351 h |
| 12 months (52 wks) | 130 h | 260 h | 468 h |

## 7. Verified resources

| Field | Meaning |
|---|---|
| `url`, `title`, `type` | article, video, course, documentation, tool, template |
| `skills` | What it teaches |
| `professions` | Relevance |
| `cost` | free, freemium, paid |
| `verified_by`, `verified_at` | Human curator and date |
| `recheck_after` | Default 180 days |
| `status` | `candidate`, `verified`, `needs_recheck`, `broken`, `retired` |

Rules:

- Only `verified` resources within `recheck_after` appear as "verified" in plans.
- A scheduled link check marks failures `broken` and removes them from **future** plan versions. Existing plan versions keep a "resource unavailable" placeholder instead of silently changing.
- Community Free Resources and AI suggestions enter as `candidate` only.
- Existing Slavo blog posts can be verified like any other resource.

## 8. Scheduling: from plan to calendar

When the learner **activates** a plan, the scheduling engine (ported Challenge Engine rules, [02 §4](./02-system-architecture.md#4-challenge-engine-reuse)) turns plan tasks into dated **occurrences**:

| Plan concept | Scheduling concept |
|---|---|
| Plan | Challenge (lifecycle, inclusive start + duration, fixed time zone) |
| Daily reflection, review cadence | Routines (recurrence) → occurrences |
| Lessons, exercises, project milestones | One-off tasks with an original date |
| Required vs optional ("go deeper") | Required / optional flag (adherence counts required only) |
| Rest days | Planned rest |
| Pause | Dates don't shift (Challenge Engine rule). Offer "re-plan from today" as a new plan version instead. |
| Reschedule a task | Changes the assigned date, keeps identity; must stay within plan dates |

Progress signals, never merged:

- **Completion:** tasks and milestones done.
- **Consistency:** adherence (Challenge Engine definition) and active days. The existing Porch-based streak becomes one input.
- **Proficiency:** milestone-assessment and exercise criteria met, per skill.

## 8a. Roadmap and progression (built in Phase 02B.2 Part B)

[20 §4](./20-mastery-learning-design.md#4-architecture-roadmap-and-progression), as built ([21 §1 B3](./21-phase-02b2-part-b-implementation-report.md#b3-mastery-based-progression-liblearningprogression-pure)): the engine stays the **roadmap**: order, prerequisites, safety topics, months, milestones, projects and the PDF. `composeDay` (`lib/learning/progression/compose.ts`, `PROGRESSION_VERSION = progression.2026-12-28.1` since B6) composes each saved study day from *roadmap + verified learner record + date*:

1. recall (budgeted: 3/5/8 minutes and 2/3/5 items for 12/24/45-minute sessions; none in the first session);
2. *Practise again* for the oldest skill whose mastery check failed (safety first), with unseen questions only; with fewer than 3 unseen questions left, the skill needs a mentor review instead;
3. the next roadmap tasks whose hard prerequisites are demonstrated or credited (hard: reviewed lessons only, since B6; guided and labelled: preview lessons, safety included);
4. after a lesson's last practice part, 3 mastery questions and the four-part explanation; then reflection.

Recall that doesn't fit moves to the next session (never safety). New material looks up to 3 tasks ahead (B6); a lesson whose check doesn't fit is issued and its check opens the next session ("Show what you understood"). Same inputs, same session; the issued session is stored and never changes. A missed past day is never issued; today's session says how many study days the learner is behind. Re-planning stays manual (§9).

**Catch-up, resume and the adaptive schedule (B6, `progression/schedule.ts`).** A part-done session resumes for 14 days. When the learner is behind, roadmap buffer days and up to 366 days after the roadmap's end become catch-up days; on track, free days stay free. `adaptiveSchedule` simulates `composeDay` over the coming study days (assuming each check passes) to project the finish date. The roadmap itself never changes; the UI and the saved PDF show the adaptive schedule and the initial roadmap separately.

## 9. Regeneration and adaptation

Plans are **versioned**. Nothing rewrites history.

| Trigger | Behavior |
|---|---|
| Learner edits profile (time, outcomes, track) | Preview a new version from today forward; completed tasks and their evidence stay |
| Falls behind (adherence < 60% for 2 weeks) | Suggest re-planning: extend, reduce scope, or adjust days. Never auto-apply. |
| Milestone assessment shows gaps | Insert `review` tasks for those skills in the next month |
| Milestone assessment shows strength | Offer to convert upcoming `learn` skills to `review` |
| Catalog update | Existing plans keep pinned versions; learners may opt in to the update |

## 10. PDF roadmap

Rendered server-side from a **plan version snapshot**, so the PDF matches what the learner saw.

> **Phase 01D:** `POST /api/plans/roadmap` regenerates the plan from the signed placement and renders it with `lib/learning/roadmap/`. It includes:
> - an "UNSAVED PREVIEW" notice;
> - the path, duration and weekly commitment;
> - milestones, weekly objectives and every scheduled session;
> - projects, completion criteria, lesson availability and the versions.
>
> Not yet: a cover with the display name, verified resources (none approved yet), and a tagged (accessible) PDF.

**Contents:**

1. Cover: learner display name, track, academy, duration, start and end dates.
2. Summary: objectives, weekly time commitment, assessment summary (what's skipped, reviewed and learned).
3. Monthly milestones, with the skills and projects each one contains.
4. Week-by-week objectives.
5. Projects and capstone briefs.
6. Verified resources by month, with verification dates.
7. Daily reflection prompts.
8. A note that the roadmap is a plan, not a certification.

**Rules:**

- Owner-only download. No email, onboarding free text or private reflections in the PDF.
- Accessible PDF: tagged, real text, logical reading order.
- File name: `slavo-roadmap-<track>-<yyyy-mm-dd>.pdf`.

## 11. Example output (abridged)

**Maya, AI for Marketing, 6 months, 30 min × 5 days, `no_code`. Placement: AI basics `review`, prompting `learn`, brand safety `learn`.**

| Month | Milestone | Example weekly objective | Project |
|---|---|---|---|
| 1 | Use AI safely at work | "Verify every claim in an AI draft before sharing it" | — |
| 2 | Prompt and brief with AI | "Write a structured brief that gets a usable first draft" | Content calendar with AI |
| 3 | AI for research and insight | "Turn 20 customer reviews into 3 verified insights" | Competitor research pack |
| 4 | Automate one reporting task (no-code) | "Map your weekly report workflow and mark automation points" | — |
| 5 | Measure and improve | "Track time saved and quality issues for 2 weeks" | — |
| 6 | Capstone | "Publish your AI campaign playbook" | **Capstone:** AI campaign playbook |

Day example (Tue, week 2): *Lesson part 1: structured prompts (10 min) · Exercise: rewrite a vague brief (15 min) · Reflection (5 min).*
