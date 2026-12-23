# 07 — Design and Learning Workspace

This document defines the public site and the learning workspace for 3.0. The **visual system** (colors, type, components, enforcement) lives in [10 — Design System: Premium Monochrome](./10-design-system.md), which supersedes [`../slavo-2.0/04-design-system.md`](../slavo-2.0/04-design-system.md) and the palette in [`../REDESIGN-BREAKDOWN.md`](../REDESIGN-BREAKDOWN.md) §7–§8.

## 1. Brand and design requirements (final amendment)

| | |
|---|---|
| Philosophy | **Never Stop Learning.** |
| Positioning | **Education for the future of work.** |
| Core message | **Master technology. Build your future. Live on your own terms.** |

1. The public website communicates **technology, artificial intelligence, continuous learning, professional development, remote work and digital freedom**.
2. Use the approved **Premium Monochrome** visual identity ([10](./10-design-system.md)). Every earlier navy and royal-blue proposal is superseded.
3. Use **editorial typography**: Geist for interface and marketing, DM Serif Display for selected editorial headlines and personal stories, Geist Mono for code.
4. Use **authentic founder photography**.
5. Keep **one consistent authenticated learning workspace** for every profession and academy.
6. Slavo.io is its own product. No LearningWar branding, naming or personal-challenge content appears on the site or in the workspace ([01 §1](./01-product-vision.md#1-vision)).

## 2. Visual system

**Status: implemented** (2026-12-16) and enforced by `tests/unit/design-system.test.ts`. Full spec: [10](./10-design-system.md).

### 2.1 Color

| Token | Hex | Role |
|---|---|---|
| `primary` | `#0F1E3D` | Text, primary buttons, dark bands |
| `charcoal` | `#1C2E55` | Primary hover, secondary dark surfaces |
| `secondary` | `#3D4659` | Secondary text |
| `muted` | `#687083` | Captions, meta, placeholders |
| `border` | `#E2E8F0` | Hairline borders, dividers |
| `subtle` | `#F2F5F9` | Hover, selected, alternate sections |
| `page` | `#F7F9FC` | Page background |
| `card` | `#FFFFFF` | Cards, panels, inputs |
| `accent` / `tint` / `glow` | `#2563EB` / `#EFF6FF` / `#60A5FA` | The single brand accent (added 2026-12-17): highlights, eyebrows, progress, active nav; `glow` on dark bands |
| `functional` | `#2563EB` | Focus indicators, links where needed, meaningful application states |

Functional state colors `danger` `#B91C1C` and `success` `#15803D` are only for errors, destructive actions and confirmations.

**Academies are not color-coded.** Decorative per-academy colors are not allowed. Academies are told apart by name, icon and photography. Progress and celebration states use `primary` with an icon and text (✓ "Milestone reached"), never color alone.

### 2.2 Typography

| Role | Font |
|---|---|
| Interface and marketing (default) | **Geist** |
| Selected editorial headlines and personal stories | **DM Serif Display** |
| Code | **Geist Mono** |

All three load through `next/font`. Every other font family has been removed.

### 2.3 Principles

Minimalist and professional, generous whitespace, strong hierarchy, thin borders, minimal shadows, no decorative gradients, no glassmorphism, no unnecessary animation.

### 2.4 Photography

- **Authentic founder photography:** real photos of Slavo working, teaching, traveling and building. No stock images of "diverse team at laptop". Replace the illustrated portrait on `/about` with a real photo.
- One photo direction per theme:

| Theme | Photo direction |
|---|---|
| Technology and AI | Hands on a keyboard, a real screen with real work, whiteboard sketches |
| Continuous learning and professional development | Slavo mentoring, a notebook, a learning session in progress |
| Remote work and digital freedom | Working from real locations: a café, a balcony in Miami, travel days |

- Every photo needs alt text describing the scene, not the mood.
- Natural light and neutral grading. Photos may be in color; the interface around them stays monochrome.

## 3. Public website

### 3.1 Navigation

Updated from the redesign breakdown to put academies first:

```
[Slavo.io]   Academies ▾   Porch   Library   Blog   Mentorship        [Log in]  [Start free]
             └ AI for Everyone · Software Engineering · AI Engineering & Automation · Digital Careers & Remote Life · All tracks
Signed in:   …                                                         🔔  (avatar ▾: My learning · Account & billing · Log out)
```

### 3.2 Routes

| Route | Page |
|---|---|
| `/` | Homepage |
| `/academies` | All four academies and every track, with availability |
| `/academies/[academy]` | Academy page: who it's for, tracks, sample plan, FAQ |
| `/tracks/[track]` | Track page: outcomes, months overview, coding level, sample day, projects, start button |
| `/start` | Onboarding → assessment → plan preview |
| `/learn` | **Redirects:** signed out → `/academies`; signed in → `/app/today`. Kept so 2.0 links work. |
| `/learn/ai-from-zero/day-1` | Kept; becomes a public sample lesson for AI From Zero |
| `/porch`, `/library`, `/blog`, `/mentorship`, `/about`, `/contact` | As in the redesign breakdown |

### 3.3 Homepage structure

1. **Hero:** "Master technology. Build your future. Live on your own terms." (DM Serif Display), with the eyebrow "Never Stop Learning" and the subline "Education for the future of work." Founder photo. Primary: **Start free**. Secondary: **Explore academies**.
2. **Themes strip:** Technology & AI · Continuous learning & professional development · Remote work & digital freedom. One line and a real photo each.
3. **Academies:** four cards with track counts and "who it's for".
4. **"Not a developer? Good."** A section for non-technical professionals with example tracks (Marketing, Finance, HR, Sales).
5. **How it works:** Onboarding → 6–9 question check → your plan → 30 minutes a day. Show a real sample plan excerpt.
6. **The workspace:** a screenshot of Today and the calendar.
7. **Porch:** recent public learning updates (display names only).
8. **Founder:** short story with a real photo.
9. **From the blog:** 3 featured posts.
10. **Final call to action.**

Claims must stay truthful: show only tracks that exist with their real status, and no invented learner numbers.

### 3.4 Track availability labels

| State | Label | Action |
|---|---|---|
| `available` | Available | Start |
| `preview` | Preview: progress not saved | Try it |
| `planned` | Coming soon | Notify me (newsletter opt-in) |

Labels use text, never color alone.

## 4. The learning workspace

**One workspace for every learner, whatever their academy, track or profession.** Content changes; layout, components and behavior don't.

### 4.1 Routes

| Route | Purpose |
|---|---|
| `/app/today` | Today's tasks, reflection, next milestone. Default signed-in home. |
| `/app/plan` | The whole plan: months → weeks → days, with explanations ("why this is here") |
| `/app/calendar` | **The single calendar:** plan tasks, rest days, Porch posts. Replaces the dashboard month grid. |
| `/app/progress` | Completion, consistency (adherence and active days) and proficiency, shown separately |
| `/app/projects` | Projects and capstone |
| `/app/lesson/[id]` | Lesson → exercise → reflection, using the Day 1 layout as the template |
| `/app/roadmap` | Download the PDF; plan versions |
| `/dashboard` | Redirects to `/app/today` |

### 4.2 Shared components

| Component | Used in |
|---|---|
| `TaskCard` (lesson, exercise, review, project, assessment, reflection) | Today, plan, calendar |
| `MilestoneBar` | Today, plan, progress |
| `WeekObjective` | Today, plan |
| `ReflectionBox` (20–1,000 chars, private, optional "share to Porch") | Today, lessons |
| `SignalPanel` (completion · consistency · proficiency, never combined) | Progress, Today |
| `PlanExplanation` | Plan, task details |
| `AskMentor` side panel | Lessons, Today |
| `EmptyState`, `Skeleton`, `Button`, `Card`, `Badge`, `Dialog` | Everywhere ([`REDESIGN-BREAKDOWN.md` §9](../REDESIGN-BREAKDOWN.md#91-build-a-small-primitives-set)) |

### 4.3 Profession-specific content inside the same layout

| Element | How it varies |
|---|---|
| Example text in lessons | Profession variant of the lesson |
| Exercises | Profession variant and automation level |
| Projects | Profession-specific templates |
| Icons on track cards | One lucide icon per track |
| Layout, navigation, colors, components | **Never vary** |

### 4.4 Accessibility

- WCAG 2.2 AA: contrast (every text token passes on card and page; checked by a unit test), keyboard access, visible focus, labeled controls, `prefers-reduced-motion`.
- Calendar has a list view as an accessible alternative to the grid.
- Status is always text and icon, not color alone.
