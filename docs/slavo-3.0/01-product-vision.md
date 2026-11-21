# 01 — Product Vision

## 1. Vision

**Slavo.io is a personalized learning and professional development platform for technical and non-technical professionals who want to master modern technology, artificial intelligence, automation, and location-independent careers.**

| | |
|---|---|
| Brand philosophy | **Never Stop Learning.** |
| Positioning | **Education for the future of work.** |
| Core message | **Master technology. Build your future. Live on your own terms.** |

The site communicates technology, artificial intelligence, continuous learning, professional development, remote work and digital freedom. The visual identity is **Premium Monochrome** ([10](./10-design-system.md)).

### 1.1 Slavo.io and LearningWar are separate products

| | Slavo.io | LearningWar |
|---|---|---|
| Focus | Personalized professional education; AI for technical and non-technical professionals; software engineering; business and workflow automation; MarTech and AI for finance; remote careers and digital entrepreneurship; personal branding and mentorship | Personal development, discipline, habits, microlearning, challenges |
| Database | Its own Supabase project | Its own Supabase project |
| Authentication | Its own | Its own |
| Deployment | Its own Vercel project | Its own |
| Identity | Slavo.io brand, Premium Monochrome | LearningWar brand |

Slavo.io **reuses architectural patterns and tested scheduling rules** from LearningWar's Challenge Engine by porting them ([02 §4](./02-system-architecture.md#4-challenge-engine-reuse)). It never merges the applications, shares a database, shares authentication, uses LearningWar branding, or adds LearningWar's personal challenges (discipline, habits, body/mind pillars).

The platform must **not** assume every learner wants to become a software engineer. A marketing manager who wants to use AI in campaigns, an accountant automating month-end reports, and a career changer becoming a front-end developer are all first-class learners. They use the same workspace, the same engine and the same progress model; only their content differs.

## 2. Who it's for

| Segment | Example learner | What they want | Coding? |
|---|---|---|---|
| **Non-technical professionals** | Marketer, accountant, HR partner, sales rep, project manager | Use AI and automation in their current job; save time; stay relevant | No, unless they choose to |
| **Business owners and creators** | Small agency owner, solo consultant, content creator | Run a leaner business with AI and automation | Rarely |
| **Technical professionals** | Developer, data analyst, IT admin | Add AI engineering, automation and agents to their skills | Yes |
| **Career changers** | Someone moving into tech (the founder's own story) | A structured route into a new role | Depends on target role |
| **Remote-work seekers** | Anyone who wants location-independent work | Skills, portfolio and habits for remote/freelance work | Depends on path |

## 3. Academies

Four academies organize the catalog. An academy is a **grouping and marketing surface**, not a separate product. Every academy uses the same onboarding, assessment, curriculum engine, scheduling, dashboard, calendar and progress model.

| Academy | Slug | Promise | Primary audience |
|---|---|---|---|
| **AI for Everyone** | `ai-for-everyone` | Use AI confidently and safely in your profession | Non-technical professionals |
| **Software Engineering** | `software-engineering` | Build software, from fundamentals to shipped products | Career changers, developers |
| **AI Engineering & Automation** | `ai-engineering-automation` | Automate work and build AI-powered systems, with or without code | Mixed: no-code to engineers |
| **Digital Careers & Remote Life** | `digital-careers-remote-life` | Build a location-independent career | Career changers, freelancers |

## 4. Track catalog

A **track** is a learning path inside an academy. Every track declares its audience and whether it involves code. The engine uses those flags; see [03](./03-onboarding-and-assessment-engine.md) and [04](./04-curriculum-engine.md).

**Coding level:** `none` (never shows code tasks) · `optional` (code variants offered if the learner opts in) · `required`.

### AI for Everyone

| Track | Slug | Coding | Notes |
|---|---|---|---|
| AI From Zero | `ai-from-zero` | none | Universal foundation. The existing nine-day curriculum from 2.0; Day 1 exists as a preview. Prerequisite module for every AI track. |
| AI for Productivity | `ai-for-productivity` | none | Personal workflows, writing, research, meetings |
| AI for Business Owners | `ai-for-business-owners` | none | Strategy, operations, customer service, cost control |
| AI for Marketing | `ai-for-marketing` | none | Research, content, campaigns, analytics, brand safety |
| Marketing Technology (MarTech) | `martech` | optional | Marketing stack, CRM, tracking, integrations, data hygiene |
| AI for Finance and Accounting | `ai-for-finance` | none | Reconciliation, reporting, analysis, controls, confidentiality |
| AI for Sales | `ai-for-sales` | none | Prospecting, research, outreach, CRM hygiene, call prep |
| AI for Human Resources | `ai-for-hr` | none | Job design, screening fairness, onboarding, policy, privacy |
| AI for Project Management | `ai-for-project-management` | none | Planning, status reporting, risk, stakeholder communication |
| AI for Data Analysis | `ai-for-data-analysis` | optional | Spreadsheets, visualization, AI-assisted analysis, optional SQL/Python |
| AI for Content Creators | `ai-for-content-creators` | none | Ideation, scripting, editing, repurposing, rights and disclosure |

### AI Engineering & Automation

| Track | Slug | Coding | Notes |
|---|---|---|---|
| Automate Your Workflow | `automate-your-workflow` | optional | Profession-neutral automation method; see [05](./05-workflow-automation-curriculum.md) |
| No-Code and Low-Code Automation | `no-code-low-code-automation` | optional | Tool-focused building with no-code and low-code platforms |
| AI Automation & Agents | `ai-automation-agents` | required | From 2.0 "AI Automation & Agents": APIs, LLM apps, agents, evaluation |
| AI for Software Engineers | `ai-for-software-engineers` | required | Added in Phase 01A; **moved here in Phase 01B** (same ID and URL) and cross-listed in Software Engineering. AI coding assistants with review, testing and security, for working developers |

### Software Engineering

| Track | Slug | Coding | Notes |
|---|---|---|---|
| JavaScript & Web Development | `javascript` | required | Replaces the 2.0 "Coding & Technology" track (split in Phase 01A): JavaScript/TypeScript, React, Node |
| Python Programming | `python` | required | Split from Coding & Technology in Phase 01A: scripts, data, small web services; base for AI engineering |
| *AI for Software Engineers* | `ai-for-software-engineers` | required | Cross-listed here; its home is AI Engineering & Automation (Phase 01B decision) |
| Build & Launch | `build-and-launch` | required | From 2.0. Ship a real product. Its structure becomes the **capstone pattern** for every academy (decision D3). |

### Future additions (documented, not tracks)

The Phase 01B coverage review found four role areas in this vision without their own track. Each overlaps an existing track, so they are recorded as future additions (`lib/learning/catalog/roadmap.ts`) and shown as "On the roadmap" on academy pages, with no page, assessment or curriculum, until their scope is approved:

| Proposed | Academy | Covered in part today by |
|---|---|---|
| Frontend Development | Software Engineering | JavaScript & Web Development |
| Backend Development | Software Engineering | Python Programming, JavaScript & Web Development |
| Full-Stack Development | Software Engineering | JavaScript & Web Development, Build & Launch |
| AI Engineering | AI Engineering & Automation | AI Automation & Agents, AI for Software Engineers |

### Digital Careers & Remote Life (proposed, decision D4)

The scope names this academy but lists no tracks. These are proposals that follow the amendment's focus (remote careers, digital entrepreneurship, personal branding, mentorship) and draw on the ~70 existing blog posts on careers, freelancing and digital nomad life. Habit and discipline content belongs to LearningWar and is not a Slavo track:

| Track | Slug | Coding | Status |
|---|---|---|---|
| Remote Career Launch | `remote-career-launch` | none | *proposed* |
| Freelancing in Tech | `freelancing-in-tech` | none | *proposed* |
| Digital Entrepreneurship | `digital-entrepreneurship` | none | *proposed*; productize a skill, first online offer, simple automation stack |
| Personal Branding for Professionals | `personal-branding` | none | *proposed*; portfolio, LinkedIn, writing in public, links to mentorship |

### Existing content mapping

| Existing asset | Becomes |
|---|---|
| 146 blog posts | Unchanged at their URLs. Tagged with skills so the curriculum engine can cite them as resources (`sf-*` → professional development resources, `js-*`/`ts-*`/`r-*` → Software Engineering, `dn-*` → Digital Careers). |
| Free resources (community links) | Candidate resources. They enter curricula only after verification ([04 §7](./04-curriculum-engine.md#7-verified-resources)). |
| Porch | The community layer for every academy: daily reflection sharing, project sharing. |
| Dashboard streaks and calendar | Extended into the single learning calendar ([07 §4](./07-design-and-learning-workspace.md#4-the-learning-workspace)). |

## 5. What a learner gets

After onboarding and a short assessment, every learner receives a **personal curriculum** containing:

- learning objectives,
- monthly milestones,
- weekly objectives,
- daily learning tasks sized to their availability,
- practical exercises,
- verified learning resources,
- profession-specific projects,
- assessments,
- a daily reflection,
- a final capstone project,
- a downloadable PDF roadmap.

Durations: **3, 6, 9 or 12 months**, fitted to their daily availability and weekly commitment.

### 5.1 Daily microlearning (Phase 01D)

Each study day is **one focused session**: 12 minutes (Daily Focus), 24 minutes (Skill Builder) or 45 minutes (Deep Learning). Every session follows **Learn → Practice → Recall → Reflect**:

- Learn: a short explanation with worked examples.
- Practice: an exercise checked against written criteria.
- Recall: knowledge checks and flashcards, with spaced reviews.
- Reflect: a short written reflection.

Rules:

- Required work never exceeds the chosen session, and never 45 minutes.
- Long topics continue across days as numbered parts.
- A session is complete when its activities are done, never because time passed.
- Lessons that aren't written yet are shown as outlines, never as lessons.

See [15](./15-mobile-and-microlearning-architecture.md) and [16](./16-phase-01d-implementation-report.md).

### 5.2 Mastery-based progression (designed for Phase 02B.2 Part B and 02B.3; not built)

The method grows into **Recall → Learn → Practice → Explain → Reflect → Review → Progress** ([20](./20-mastery-learning-design.md)):

- Every session after the first opens with retrieval practice on the last completed lesson and any reviews due, inside the same 12-, 24- or 45-minute session.
- Every lesson ends with a practical activity, tied to the learner's work where possible, and a short explanation: what they did, how it works, what problem it solves and what they learned. Both go into a private learning journal.
- Content that depends on a skill unlocks when the learner has **demonstrated** it: server-graded checks right first time, plus their own evidence. When they haven't yet, they get corrective explanations, focused practice and another try with new questions, as often as they need.
- Completion, recall, practical evidence and demonstrated mastery are four separate signals. Earned progress is never taken away; forgetting only brings a review forward.
- No AI decides a score. Gamification (goal-based XP, milestone achievements) comes after this cycle works.

## 6. Principles

Carried from 2.0, plus new ones for 3.0:

1. **Practice proves learning.** Completion, consistency and proficiency stay separate. Finishing lessons or keeping a streak never claims mastery.
2. **Relevance over volume.** Learners only see content, questions and tasks relevant to their profession, track and coding preference.
3. **Deterministic first.** Curricula are assembled from a curated skill catalog and templates by rules that can be tested. AI may personalize wording, but the plan must be complete and correct with AI switched off.
4. **Verified resources only.** Nothing enters a curriculum as a "verified resource" without a recorded human verification.
5. **Truthful product.** No invented testimonials, learner counts or outcomes. Planned tracks are labeled planned.
6. **Private by default.** Onboarding answers, assessment results, reflections and exercise work are private. Sharing to the Porch is always explicit.
7. **Safe AI use is part of the curriculum.** Every AI track teaches verification, human review and protection of confidential information.
8. **One system.** Academies differ in content, never in infrastructure.
9. **Short, daily, honest.** Microlearning sessions of 12, 24 or 45 minutes. Activities, not elapsed time, show that learning happened.
10. **One experience on every device.** Web and the future mobile app share one content model, one engine and the same server APIs.

## 7. Scope

### In scope for 3.0

- Academy and track catalog (data-driven).
- Personalized onboarding.
- Track- and profession-specific placement assessment (6–9 questions).
- Curriculum engine: skill catalog, dependency graph, templates, scheduling.
- Daily learning workspace: today's tasks, exercises, reflection, progress, calendar.
- Profession-specific projects and a final capstone.
- PDF roadmap export.
- Workflow automation education across no-code, low-code and code.
- Public site redesign in Premium Monochrome around **technology, AI, continuous learning, professional development, remote work and digital freedom**.

### Out of scope for 3.0

- Separate apps, dashboards or engines per academy.
- Certificates that claim accreditation.
- Merging with LearningWar, AriClear or Prototype.NEXT applications, or sharing their databases, authentication or deployments. The Challenge Engine's rules are ported, with no runtime dependency (decision D1, resolved).
- LearningWar branding and personal-challenge content (discipline, habits, microlearning challenges).
- Full catalog content for every track at launch. Tracks launch one at a time ([09](./09-delivery-plan.md)).

## 8. How we'll know it works

Measure from real usage only:

| Signal | Measure |
|---|---|
| Activation | Share of new sign-ups who finish onboarding, the assessment and Day 1 |
| Fit | Share of learners who keep the generated plan without regenerating it in week 1 |
| Consistency | Weekly adherence (required tasks done ÷ required tasks due), as defined by the Challenge Engine |
| Proficiency | Assessment and exercise criteria met, per skill |
| Completion | Monthly milestones reached; capstones submitted |
| Relevance | Learner rating of "this task was relevant to my job" (1–5), per task type |
