/**
 * PDF roadmap (Phase 01D). Built only from a plan the server just generated
 * from a verified placement, so it shows exactly what the plan view shows:
 * the same months, weeks, days, tasks, minutes and versions.
 */
import type { Plan, PlanTask } from "../curriculum/types";
import type { LessonSource } from "../microlearning/assemble";
import { renderPdf, type PdfLine } from "./pdf";

export const ROADMAP_VERSION = "roadmap.2026-12-21.2";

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
export function roadmapLines(plan: Plan, lessons: LessonSource): PdfLine[] {
  const lines: PdfLine[] = [];
  const heading = (text: string) => lines.push({ text, role: "h2", size: 14, bold: true, gap: 14 });
  const sub = (text: string, gap = 8, role: "h3" | "h4" = "h3") => lines.push({ text, role, size: 11, bold: true, gap });
  const body = (text: string, indent = 0, muted = false) => lines.push({ text, role: "p", indent, muted });
  const item = (text: string, indent = 0, muted = false) => lines.push({ text, role: "li", indent, muted });

  lines.push({ text: `Learning roadmap: ${plan.trackName}`, role: "h1", size: 20, bold: true });
  lines.push({
    role: "p",
    text: "UNSAVED PREVIEW. Generated from an unsaved plan preview on Slavo.io. Nothing is stored and progress isn't tracked; generate a new roadmap if you change your plan.",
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

  heading("Objectives");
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

  heading("Schedule");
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

export function roadmapPdf(plan: Plan, lessons: LessonSource): Uint8Array {
  return renderPdf(roadmapLines(plan, lessons), {
    title: `Slavo.io learning roadmap: ${plan.trackName}`,
    subject: "Unsaved preview: generated from an unsaved plan preview on Slavo.io. Nothing is stored and progress isn't tracked.",
    lang: "en-GB",
    footer: `Slavo.io · ${plan.trackName} · Unsaved preview · ${plan.versions.template}`,
  });
}
