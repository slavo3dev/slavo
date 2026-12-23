/**
 * Calendar-date helpers for plans. A plan is a list of calendar dates in the
 * learner's time zone: dates are ISO strings (yyyy-mm-dd) and all arithmetic
 * is done on UTC midnights, so daylight-saving changes can never skip or
 * repeat a day. The time zone decides only what "today" is.
 */
import type { Weekday } from "../onboarding/options";
import { addMonthsIso, parseIsoDate } from "../onboarding/schedule";

const WEEKDAY_BY_INDEX: Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MAX_TIME_ZONE_LENGTH = 64;
const TIME_ZONE_SHAPE = /^(UTC|[A-Za-z]+(?:\/[A-Za-z0-9_+-]+){1,2})$/;

export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_TIME_ZONE_LENGTH || !TIME_ZONE_SHAPE.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The calendar date it is right now in a time zone. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDaysIso(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  if (!date) throw new Error(`Invalid date: ${iso}`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weekdayOf(iso: string): Weekday {
  const date = parseIsoDate(iso);
  if (!date) throw new Error(`Invalid date: ${iso}`);
  return WEEKDAY_BY_INDEX[date.getUTCDay()];
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: string, b: string): number {
  const start = parseIsoDate(a);
  const end = parseIsoDate(b);
  if (!start || !end) throw new Error("Invalid date");
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

/** Start dates offered in the learner's time zone: today to 90 days ahead. */
export function startDateBoundsIn(timeZone: string, now: Date = new Date()): { min: string; max: string } {
  const min = todayInTimeZone(timeZone, now);
  return { min, max: addDaysIso(min, 90) };
}

/** Month k of a plan runs from start + k months (inclusive) to start + k + 1 months (exclusive). */
export function monthBoundaries(startDate: string, months: number): { start: string; end: string }[] {
  const result: { start: string; end: string }[] = [];
  for (let index = 0; index < months; index += 1) {
    const start = addMonthsIso(startDate, index);
    const end = addMonthsIso(startDate, index + 1);
    if (!start || !end) throw new Error("Invalid start date");
    result.push({ start, end });
  }
  return result;
}

/** A sensible default zone for the browser, falling back to UTC. */
export function browserTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTimeZone(zone) ? zone : "UTC";
  } catch {
    return "UTC";
  }
}

/** Time zones for the onboarding picker. Falls back to a short list on engines without `supportedValuesOf`. */
export function timeZoneOptions(current?: string): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
  const zones = typeof intl.supportedValuesOf === "function" ? intl.supportedValuesOf("timeZone") : ["Europe/London", "Europe/Belgrade", "America/New_York", "America/Los_Angeles", "Asia/Tokyo", "Australia/Sydney"];
  const list = ["UTC", ...zones.filter((zone) => zone !== "UTC")];
  if (current && !list.includes(current) && isValidTimeZone(current)) list.unshift(current);
  return list;
}
