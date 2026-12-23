# 03 — Onboarding and Assessment Engine

> **Implementation status (Phase 01B, 2026-12-18):** onboarding (`/start`), "help me choose" and the assessment engine are implemented for AI From Zero and AI for Marketing as a session preview: nothing is stored. Code: `lib/learning/onboarding/`, `lib/learning/assessment/`, `lib/learning/catalog/recommend.ts`. Differences from this spec are listed in [13 §3.2](./13-phase-01b-implementation-report.md#32-help-me-choose) and [13 §8](./13-phase-01b-implementation-report.md#8-known-limitations). The main ones: safety skills are never placed `skip`; only single-answer item types exist; prerequisite inference, retake limits and the time-zone field wait for Phase 01C and persistence.
>
> **Phase 01C update (2026-12-19):**
> - Onboarding collects a **time zone** (`timeZone`); the start date is checked against today in that zone.
> - The score route returns a **signed, 2-hour placement handoff**, which the plan route verifies; the browser never sends scores.
> - Prerequisite inference is implemented in the curriculum engine: an unmeasured prerequisite of a `skip` skill is treated as `review`.
>
> See [14 §3.3–3.4](./14-phase-01c-implementation-report.md#33-engine-liblearningcurriculumenginets).

## 1. Purpose

Onboarding learns **who the learner is and what they want**. The assessment learns **what they already know**, using 6–9 questions chosen for their profession and track. Together they feed the curriculum engine ([04](./04-curriculum-engine.md)).

The rule that shapes both: **non-technical learners are never asked irrelevant programming questions.**

## 2. Onboarding

### 2.1 Flow

```
1. Goal          → choose academy and track (or "help me choose")
2. Background    → profession, role level, industry
3. Experience    → AI experience, technical experience, coding preference
4. Outcomes      → career objective, desired outcomes (pick up to 3)
5. Time          → duration (3/6/9/12 months), daily availability, weekly commitment
6. Review        → summary, edit, consent, then start assessment
```

Target: under 3 minutes. Every step can be edited later from **Account → Learning profile**. Changing it offers to regenerate the plan ([04 §9](./04-curriculum-engine.md#9-regeneration-and-adaptation)).

### 2.2 Fields

| Field | Type | Values | Used for |
|---|---|---|---|
| `academy`, `track` | catalog slugs | From [01 §4](./01-product-vision.md#4-track-catalog) | Template and assessment blueprint |
| `profession` | enum | `marketing`, `finance_accounting`, `sales`, `human_resources`, `project_management`, `business_owner`, `content_creator`, `data_analysis`, `operations`, `customer_support`, `education`, `healthcare_admin`, `software_engineering`, `it_operations`, `design`, `student`, `career_changer`, `other` | Item selection, profession-specific modules and projects |
| `professional_background` | short text (≤ 280 chars), optional | Free text | Personalizing examples only; never shared |
| `role_level` | enum | `entry`, `mid`, `senior`, `manager`, `executive`, `owner`, `not_working` | Project scope and examples |
| `career_objective` | enum | `use_ai_in_current_role`, `automate_my_work`, `get_promoted`, `change_role`, `move_into_tech`, `start_freelancing`, `work_remotely`, `start_or_grow_business`, `personal_interest` | Template variant, milestone framing |
| `ai_experience` | enum | `none`, `tried_chat_tools`, `use_weekly`, `use_daily_at_work`, `build_with_ai` | Assessment difficulty start; skip of AI basics |
| `technical_experience` | enum | `none`, `spreadsheets`, `no_code_tools`, `some_scripting`, `professional_developer` | Assessment blueprint; automation level |
| `coding_preference` | enum | `no_code`, `open_to_low_code`, `want_to_learn_code`, `already_code` | **Gate for all programming content** (§3.4) |
| `desired_outcomes` | up to 3 | Track-specific list (e.g. Marketing: "faster content production", "better campaign analysis", "automated reporting") | Prioritizing skills and projects |
| `duration_months` | enum | `3`, `6`, `9`, `12` | Plan length |
| `daily_minutes` | enum | `15`, `30`, `45`, `60`, `90`, `120` | Task sizing |
| `weekly_days` | integer | 1–7 | Days with scheduled tasks; the rest are planned rest |
| `preferred_days` | weekday set, optional | Mon–Sun | Which days get tasks |
| `time_zone` | IANA string | Detected, editable | Scheduling (fixed per plan) |
| `ai_personalization_consent` | boolean | default `false` | Whether profile text may be sent to an AI provider ([02 §6](./02-system-architecture.md#6-ai-usage)) |

**Weekly capacity** = `daily_minutes × weekly_days`. The curriculum engine checks the plan fits this ([04 §6](./04-curriculum-engine.md#6-fitting-the-plan-to-time)).

### 2.3 "Help me choose"

For learners who don't know which track to pick. Three questions (career objective, coding preference, profession) map to a recommended track through a rules table stored in the catalog. For example:

| Objective | Coding preference | Profession | Recommended track |
|---|---|---|---|
| `use_ai_in_current_role` | any | `marketing` | AI for Marketing |
| `automate_my_work` | `no_code` / `open_to_low_code` | any | Automate Your Workflow |
| `automate_my_work` | `already_code` | any | AI Automation & Agents (`want_to_learn_code` gets Automate Your Workflow, since Agents requires programming fundamentals) |
| `move_into_tech` | `want_to_learn_code` | any | JavaScript & Web Development (Python for `data_analysis`); the 2.0 Coding & Technology track was split in Phase 01A |
| `work_remotely` / `start_freelancing` | `no_code` | any | Remote Career Launch *(proposed)* |
| `personal_interest` | any | any | AI From Zero |

If nothing matches, recommend **AI From Zero**.

## 3. Assessment engine

### 3.1 What it is and isn't

| It is | It isn't |
|---|---|
| A short **placement** check: what can be skipped, reviewed or must be learned | An exam, a grade or a certification |
| 6–9 questions chosen for the learner's profession and track | The same test for everyone |
| Deterministic and explainable | AI-graded |
| Retakeable | A mastery claim. Placement is **not** proficiency evidence. |

### 3.2 Question bank

Each item is catalog data:

| Field | Description |
|---|---|
| `id`, `version` | Stable identity; changes create a new version |
| `skill_ids` | The skill(s) the item measures (1–2) |
| `tracks` | Tracks it applies to (`*` = all) |
| `professions` | Professions it applies to (`*` = all) |
| `requires_coding` | `true` if answering needs reading or writing code |
| `difficulty` | 1 (basic) to 3 (advanced) |
| `type` | `single_choice`, `multi_choice`, `scenario_choice`, `ordering`, `self_rating` |
| `prompt`, `options` | Shown to the learner |
| `answer_key` | Server-only |
| `feedback` | Short explanation shown after submission |
| `status` | `draft`, `reviewed`, `published`, `retired` |

**Item types.** Prefer `scenario_choice`: realistic work situations ("Your manager asks you to summarize 40 customer interviews with AI. What do you do first?"). They measure judgment, which is what non-technical tracks teach. `self_rating` is allowed at most once per assessment and only counts as a weak signal.

### 3.3 Blueprints

Each track has a blueprint that defines how many items come from each pool. Total is always **6–9**.

| Pool | Purpose | Default count |
|---|---|---|
| **Universal AI literacy** | Limits, verification, safe use, confidentiality | 2 |
| **Profession context** | Applying AI or automation in *their* job | 2–3 |
| **Track core skills** | The track's first-month skills | 2–3 |
| **Technical** | Code, APIs, data formats | 0–2, **only if the gate in §3.4 allows** |

Example blueprints:

| Track | Universal | Profession | Track core | Technical | Total |
|---|---|---|---|---|---|
| AI From Zero | 3 | 2 | 1 | 0 | 6 |
| AI for Marketing | 2 | 3 | 2 | 0 | 7 |
| AI for Finance and Accounting | 2 | 3 | 2 | 0 | 7 |
| MarTech | 2 | 2 | 2 | 0–1 (gated) | 6–7 |
| AI for Data Analysis | 2 | 2 | 2–3 | 0–2 (gated) | 6–9 |
| Automate Your Workflow | 2 | 2 | 3 | 0–2 (gated) | 7–9 |
| No-Code and Low-Code Automation | 1 | 2 | 3 | 0–1 (gated) | 6–7 |
| AI Automation & Agents | 1 | 1 | 3 | 2 | 7 |
| Coding & Technology | 1 | 0 | 3 | 3–4 | 7–8 |

### 3.4 The coding gate

`requires_coding = true` items are eligible **only when all** of these hold:

1. the track's coding level is `optional` or `required`, **and**
2. `coding_preference` is `want_to_learn_code` or `already_code`, **or** the track's coding level is `required`.

For `want_to_learn_code` on an `optional` track, at most **one** basic (difficulty 1) code item is shown, to place the learner. If the gate is closed, the technical pool's slots are filled from the profession and track-core pools, so the total stays 6–9.

This is a hard rule with a dedicated test ([08 §3](./08-qa-plan.md#3-unit-and-property-tests)).

### 3.5 Selection algorithm

Deterministic given `(learner_profile, blueprint_version, bank_version, seed)`:

1. Filter the bank to `status = published` items matching the track and profession (`*` matches all), and apply the coding gate.
2. For each pool in the blueprint, choose items that **maximize distinct skills covered**, at a starting difficulty set by experience:
   - `ai_experience` `none`/`tried_chat_tools` → difficulty 1;
   - `use_weekly`/`use_daily_at_work` → 2;
   - `build_with_ai` → 2–3.
3. Break ties with a seeded shuffle (seed stored with the assessment, so it can be reproduced).
4. If a pool can't be filled, borrow from the next pool in this order: track core → profession → universal. If fewer than 6 items exist in total, **don't start the assessment**. Fall back to placing the learner at the track's start and log a catalog-coverage error.
5. Order items: universal first (easy start), then profession, track core, technical.

### 3.6 Scoring and placement

Each response is scored against the server-side key (`1` correct, `0` incorrect; `multi_choice` and `ordering` allow partial credit in 0.5 steps). Per skill:

| Evidence for the skill | Placement | Curriculum effect |
|---|---|---|
| All items correct at difficulty ≥ 2 | `skip` | Skill's lessons removed; a short review task added in month 1 |
| All correct at difficulty 1, or mixed | `review` | Lessons kept but shortened; practice kept |
| Any incorrect at difficulty 1, or no items | `learn` | Full module |

Skills the assessment doesn't measure default to `learn`, except prerequisites of a `skip` skill whose own items were all correct; those are inferred as `review`.

`self_rating` alone can move a skill from `learn` to `review`, never to `skip`.

The learner sees a **results summary** in plain language: "You already know: …", "We'll review: …", "You'll learn: …". It includes each item's feedback. Nothing is labeled "mastered".

### 3.7 Retakes and versioning

- The assessment can be retaken once per 7 days, or at any time when the learner changes track.
- Assessments store the blueprint, bank versions and seed, so past results stay interpretable after content changes.
- Responses are private and owner-scoped.

### 3.8 Accessibility

- One question per screen, a progress indicator ("3 of 7"), and back navigation.
- Native radio and checkbox controls with labels; `ordering` has a keyboard alternative (move up/down buttons).
- No time limit.
- Code items use real text, never images of code.

## 4. Example: three learners

| | Maya, marketing manager | Daniel, accountant | Ana, career changer |
|---|---|---|---|
| Track | AI for Marketing | AI for Finance and Accounting | Coding & Technology |
| Coding preference | `no_code` | `open_to_low_code` | `want_to_learn_code` |
| Duration / time | 6 months, 30 min × 5 days | 3 months, 45 min × 4 days | 12 months, 90 min × 6 days |
| Items | 7: 2 universal, 3 marketing, 2 track core, **0 code** | 7: 2 universal, 3 finance, 2 track core, **0 code** (track is `none`) | 8: 1 universal, 3 track core, 4 technical |
| Sample item | "An AI tool drafts a product claim citing a study. Before publishing you…" | "You want AI to help reconcile two exports containing client names. What's the safest first step?" | "What does this function return for `[]`?" |
| Placement result | AI basics `review`; prompt writing `learn`; brand safety `learn` | AI limits `skip`; spreadsheet automation `learn`; confidentiality `review` | HTML/CSS `review`; JavaScript `learn` |
