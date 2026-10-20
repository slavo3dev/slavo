import type { DurationMonths } from "../catalog/types";
import type { Weekday } from "./options";
import { WEEKDAYS } from "./options";

/** Average weeks per month (52 weeks / 12 months). */
export const WEEKS_PER_MONTH = 52 / 12;

export interface ScheduleInput {
  durationMonths: DurationMonths;
  /** Minutes per study day: the session length (or a legacy daily setting). */
  dailyMinutes: number;
  studyDays: Weekday[];
  /** ISO date (yyyy-mm-dd). */
  startDate: string;
}

export interface ScheduleEstimate {
  studyDaysPerWeek: number;
  weeklyMinutes: number;
  /** Rounded to the nearest half hour. */
  weeklyHours: number;
  weeks: number;
  /** Rounded to the nearest hour. */
  totalHours: number;
  /** ISO date the plan would end, or null if the start date is invalid. */
  endDate: string | null;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses yyyy-mm-dd as a UTC calendar date; null if malformed or not a real date. */
export function parseIsoDate(value: string): Date | null {
  if (!ISO_DATE.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export function addMonthsIso(value: string, months: number): string | null {
  const date = parseIsoDate(value);
  if (!date) return null;
  const day = date.getUTCDate();
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

/**
 * Estimated learning time (03 §2.2: weekly capacity = daily minutes × study
 * days). Hours are estimates for planning, not a promise of plan content.
 */
export function estimateSchedule(input: ScheduleInput): ScheduleEstimate {
  const studyDaysPerWeek = new Set(input.studyDays.filter((day) => WEEKDAYS.includes(day))).size;
  const weeklyMinutes = input.dailyMinutes * studyDaysPerWeek;
  const weeks = Math.round(input.durationMonths * WEEKS_PER_MONTH);
  return {
    studyDaysPerWeek,
    weeklyMinutes,
    weeklyHours: Math.round((weeklyMinutes / 60) * 2) / 2,
    weeks,
    // Integer arithmetic (minutes × months × 52 / (12 × 60)) avoids floating-point rounding drift.
    totalHours: Math.round((weeklyMinutes * input.durationMonths * 52) / (12 * 60)),
    endDate: addMonthsIso(input.startDate, input.durationMonths),
  };
}

/** Earliest and latest start dates offered (today to 90 days ahead), as ISO dates. */
export function startDateBounds(today: Date): { min: string; max: string } {
  const min = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  const max = new Date(min);
  max.setUTCDate(max.getUTCDate() + 90);
  return { min: min.toISOString().slice(0, 10), max: max.toISOString().slice(0, 10) };
}

export function formatHours(hours: number): string {
  return `${hours.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${hours === 1 ? "hour" : "hours"}`;
}
