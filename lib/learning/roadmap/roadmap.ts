/**
 * PDF roadmap (Phase 01D). Built only from a plan the server just generated
 * from a verified placement, so it shows exactly what the plan view shows:
 * the same months, weeks, days, tasks, minutes and versions.
 */
import type { Plan, PlanTask } from "../curriculum/types";
import type { LessonSource } from "../microlearning/assemble";
import { renderPdf, type PdfLine } from "./pdf";

export const ROADMAP_VERSION = "roadmap.2026-12-28.1";

/**
 * B6: a saved plan's PDF adds the adaptive schedule, worked out from the learner's progress, and
 * labels the plan's own dates as the initial roadmap. Plain data, so this module stays pure.
 */
export interface SavedRoadmap {
  generatedOn: string;
  progress: { lessonsCompleted: number; demonstrated: number; totalSkills: number };
  schedule: {
    plannedEndDate: string;
    projectedEndDate: string | null;
    behindDays: number;
    complete: boolean;
    sessions: { date: string; kind: "roadmap" | "buffer" | "after_end"; minutes: number; items: { title: string; plannedDate: string }[] }[];
  };
}

/** Sessions listed in the PDF's adaptive schedule; the rest are counted. */
export const PDF_SCHEDULE_SESSIONS = 40;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAY: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
const DAY_NAMES: Record<string, string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };

/** "4 Jan 2027", independent of the runtime's locale data. */
export function roadmapDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

const hours = (minutes: number) => `${Math.round((minutes / 60) * 10) / 10} h`;

export function taskLabel(task: PlanTask, lessons: LessonSource): string {
  const part = task.part ? ` (part ${task.part.index}/${task.part.of})` : "";
  const outline = task.skillId && task.content.status !== "self_guided" && !lessons.forSkill(task.skillId) ? " [outline]" : "";
  return `${task.title}${part}, ${task.minutes} min${outline}`;
}

/**
 * The roadmap as lines of text, in the order the PDF prints them (which is
 * also the tagged reading order). Each line has a role: H1 title, H2 sections,
 * H3 projects and months, H4 weeks, paragraphs, and list items.
 */
export function roadmapLines(plan: Plan, lessons: LessonSource, saved?: SavedRoadmap): PdfLine[] {
  const lines: PdfLine[] = [];
  const heading = (text: string) => lines.push({ text, role: "h2", size: 14, bold: true, gap: 14 });
  const sub = (text: string, gap = 8, role: "h3" | "h4" = "h3") => lines.push({ text, role, size: 11, bold: true, gap });
  const body = (text: string, indent = 0, muted = false) => lines.push({ text, role: "p", indent, muted });
  const item = (text: string, indent = 0, muted = false) => lines.push({ text, role: "li", indent, muted });

  lines.push({ text: `Learning roadmap: ${plan.trackName}`, role: "h1", size: 20, bold: true });
  lines.push({
    role: "p",
    text: saved
      ? `SAVED PLAN, ${roadmapDate(saved.generatedOn)}. Part 1 is your adaptive schedule, worked out today from your progress; it moves when you miss or add study days. Part 2 is your initial roadmap: the plan as first made. Its dates don't move.`
      : "UNSAVED PREVIEW. Generated from an unsaved plan preview on Slavo.io. Nothing is stored and progress isn't tracked; generate a new roadmap if you change your plan.",
    size: 9,
    bold: true,
    gap: 6,
  });

  heading("Learning path");
  const days = plan.months.flatMap((month) => month.weeks.flatMap((week) => week.days));
  const weekdays = [...new Set(days.map((day) => day.weekday))];
  body(`${plan.durationMonths} months: ${roadmapDate(plan.startDate)} to ${roadmapDate(plan.endDate)} (${plan.timeZone.replace(/_/g, " ")})`);
  body(plan.session ? `Session: ${plan.session.minutes} minutes, ${plan.session.name} (Learn ${plan.session.allocation.learn}, Practice ${plan.session.allocation.practice}, Recall ${plan.session.allocation.recall}, Reflect ${plan.session.allocation.reflect})` : "Daily study time: legacy minutes-per-day plan");
  body(`Study days: ${weekdays.map((day) => DAY_NAMES[day]).join(", ")}`);
  body(`Weekly commitment: ${plan.time.weeklyMinutes} minutes. Scheduled: ${hours(plan.time.requiredMinutes)} of ${hours(plan.time.availableMinutes)} available.`);
  body(plan.statusMessage, 0, true);

  if (saved) {
    const { schedule, progress } = saved;
    heading("Part 1. Your adaptive schedule");
    body(`Progress: ${progress.lessonsCompleted} lessons completed; ${progress.demonstrated} of ${progress.totalSkills} skills demonstrated or credited.`);
    if (schedule.complete) body("Every lesson on your roadmap is done. Reviews come back on your study days when they're due.");
    else {
      body(
        schedule.projectedEndDate
          ? `At one session per study day you'd finish around ${roadmapDate(schedule.projectedEndDate)}. Your initial roadmap ends ${roadmapDate(schedule.plannedEndDate)}.`
          : `Your remaining work can't all be placed yet (a lesson is waiting for a check). Your initial roadmap ends ${roadmapDate(schedule.plannedEndDate)}.`,
      );
      if (schedule.behindDays) body(`You're about ${schedule.behindDays} study ${schedule.behindDays === 1 ? "day" : "days"} behind the initial roadmap. Nothing you've completed is lost; the remaining work moves later.`);
      body("This assumes a session on each study day and that each check passes. Each session also starts with recall of earlier lessons.", 0, true);
      for (const session of schedule.sessions.slice(0, PDF_SCHEDULE_SESSIONS)) {
        const kind = session.kind === "roadmap" ? "" : session.kind === "buffer" ? " (catch-up on a free day)" : " (catch-up after the roadmap)";
        item(`${WEEKDAY[weekdayKey(session.date)]} ${roadmapDate(session.date)}${kind}, about ${session.minutes} min: ${session.items.map((entry) => (entry.plannedDate < session.date ? `${entry.title} (planned ${roadmapDate(entry.plannedDate)})` : entry.title)).join("; ")}`, 12);
      }
      if (schedule.sessions.length > PDF_SCHEDULE_SESSIONS) body(`And ${schedule.sessions.length - PDF_SCHEDULE_SESSIONS} more sessions after these.`, 0, true);
    }
  }

  heading(saved ? "Part 2. Your initial roadmap" : "Objectives");
  if (saved) sub("Objectives", 6);
  for (const objective of plan.objectives) item(`${objective.goal ? "Your goal: " : ""}${objective.text}`);

  heading("Monthly milestones");
  for (const month of plan.months) item(`Month ${month.index + 1} (${roadmapDate(month.startDate)} to ${roadmapDate(month.endDate)}): ${month.milestone}. ${hours(month.minutes)}.`);

  heading("Projects");
  for (const project of plan.projects) {
    sub(`${project.title} (month ${project.month + 1}, ${project.minutes} min)`, 6);
    body(project.brief);
    body(project.tailoring, 0, true);
    for (const requirement of project.requirements) item(`- ${requirement}`, 12);
    body(`Done when: ${project.completion.join("; ")}.`, 0, true);
  }
  for (const project of plan.omittedProjects ?? []) body(`Left out: ${project.reason}`, 0, true);

  heading("Lesson availability");
  const written = plan.skills.filter((skill) => lessons.forSkill(skill.skillId)).length;
  body(`${written} of ${plan.skills.length} skills have a written lesson (in preview, awaiting review). The rest are outlines: goals and practice are defined, but the lesson isn't written yet.`);
  for (const skill of plan.skills) item(`${skill.title}: ${lessons.forSkill(skill.skillId) ? "written lesson" : "outline"}${skill.safety ? " (required safety topic)" : ""}`, 12);

  heading(saved ? "Initial roadmap schedule (original dates)" : "Schedule");
  for (const month of plan.months) {
    sub(`Month ${month.index + 1}: ${month.milestone}`, 12);
    body(month.objective, 0, true);
    body(`Month complete when: ${month.completion.join("; ")}.`, 0, true);
    for (const week of month.weeks) {
      sub(`Week ${week.index}: ${roadmapDate(week.startDate)} to ${roadmapDate(week.endDate)}, ${week.minutes} min`, 6, "h4");
      body(week.objective, 0, true);
      for (const day of week.days) {
        if (day.buffer) {
          item(`${WEEKDAY[day.weekday]} ${roadmapDate(day.date)}: buffer day (catch up or rest)`, 12);
          continue;
        }
        item(`${WEEKDAY[day.weekday]} ${roadmapDate(day.date)}, ${day.minutes} min: ${day.tasks.map((task) => taskLabel(task, lessons)).join("; ")}`, 12);
      }
    }
  }

  heading("How you'll know you've finished");
  for (const criterion of plan.completion) item(`- ${criterion}`);

  heading("Versions");
  const versions = plan.versions;
  body(`Engine ${versions.engine}; template ${versions.template}; skill graph ${versions.skillGraph}; lessons ${versions.lessons}; catalog ${versions.catalog}; assessment ${versions.assessment.blueprint} / ${versions.assessment.bank}; ${ROADMAP_VERSION}.`, 0, true);
  return lines;
}

export function roadmapPdf(plan: Plan, lessons: LessonSource, saved?: SavedRoadmap): Uint8Array {
  return renderPdf(roadmapLines(plan, lessons, saved), {
    title: `Slavo.io learning roadmap: ${plan.trackName}`,
    subject: saved
      ? `Saved plan: adaptive schedule from your progress on ${saved.generatedOn}, and the initial roadmap.`
      : "Unsaved preview: generated from an unsaved plan preview on Slavo.io. Nothing is stored and progress isn't tracked.",
    lang: "en-GB",
    footer: `Slavo.io · ${plan.trackName} · ${saved ? `Saved plan, ${saved.generatedOn}` : "Unsaved preview"} · ${plan.versions.template}`,
  });
}

function weekdayKey(iso: string): string {
  return ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date(`${iso}T00:00:00Z`).getUTCDay()];
}
