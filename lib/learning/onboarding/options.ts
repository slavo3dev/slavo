/**
 * Onboarding answer values and their labels (03 §2.2). Shared by the /start
 * wizard, the recommendation rules and the assessment API, so every layer
 * validates against the same lists.
 */

export interface Option<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

const values = <T extends string>(options: readonly Option<T>[]) => options.map((option) => option.value);

export type RoleLevel = "entry" | "mid" | "senior" | "manager" | "executive" | "owner" | "not_working";
export const roleLevels: readonly Option<RoleLevel>[] = [
  { value: "entry", label: "Entry level" },
  { value: "mid", label: "Mid level" },
  { value: "senior", label: "Senior" },
  { value: "manager", label: "Manager" },
  { value: "executive", label: "Executive" },
  { value: "owner", label: "Business owner or founder" },
  { value: "not_working", label: "Not working right now" },
];

export type CareerObjective =
  | "use_ai_in_current_role"
  | "automate_my_work"
  | "get_promoted"
  | "change_role"
  | "move_into_tech"
  | "start_freelancing"
  | "work_remotely"
  | "start_or_grow_business"
  | "personal_interest";
export const careerObjectives: readonly Option<CareerObjective>[] = [
  { value: "use_ai_in_current_role", label: "Use AI in my current role" },
  { value: "automate_my_work", label: "Automate repetitive work" },
  { value: "get_promoted", label: "Grow in my role or get promoted" },
  { value: "change_role", label: "Change to a different role" },
  { value: "move_into_tech", label: "Move into a technical career" },
  { value: "start_freelancing", label: "Start freelancing" },
  { value: "work_remotely", label: "Work remotely" },
  { value: "start_or_grow_business", label: "Start or grow a business" },
  { value: "personal_interest", label: "Personal interest" },
];

export type AiExperience = "none" | "tried_chat_tools" | "use_weekly" | "use_daily_at_work" | "build_with_ai";
export const aiExperiences: readonly Option<AiExperience>[] = [
  { value: "none", label: "I haven't used AI tools", description: "Completely new to AI." },
  { value: "tried_chat_tools", label: "I've tried a chat assistant", description: "A few times, mostly out of curiosity." },
  { value: "use_weekly", label: "I use AI most weeks", description: "For some tasks, not every day." },
  { value: "use_daily_at_work", label: "I use AI daily at work", description: "It's part of how I work." },
  { value: "build_with_ai", label: "I build things with AI", description: "Automations, prompts for others, or apps." },
];

export type TechnicalExperience = "none" | "spreadsheets" | "no_code_tools" | "some_scripting" | "professional_developer";
export const technicalExperiences: readonly Option<TechnicalExperience>[] = [
  { value: "none", label: "Email and documents", description: "Everyday office tools." },
  { value: "spreadsheets", label: "Spreadsheets", description: "Formulas, filters and charts." },
  { value: "no_code_tools", label: "No-code tools", description: "Automation or app builders." },
  { value: "some_scripting", label: "Some scripting", description: "I've written small scripts or queries." },
  { value: "professional_developer", label: "I'm a developer", description: "I write code professionally." },
];

export type CodingPreference = "no_code" | "open_to_low_code" | "want_to_learn_code" | "already_code";
export const codingPreferences: readonly Option<CodingPreference>[] = [
  { value: "no_code", label: "No code, please", description: "Keep everything in everyday tools." },
  { value: "open_to_low_code", label: "Open to light formulas", description: "Spreadsheet formulas or simple expressions are fine." },
  { value: "want_to_learn_code", label: "I want to learn to code", description: "Include coding where the track allows it." },
  { value: "already_code", label: "I already code", description: "Use code wherever it helps." },
];

export type DailyMinutes = 15 | 30 | 45 | 60 | 90 | 120;
export const dailyMinuteOptions: readonly DailyMinutes[] = [15, 30, 45, 60, 90, 120];

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const weekdays: readonly Option<Weekday>[] = [
  { value: "mon", label: "Monday" },
  { value: "tue", label: "Tuesday" },
  { value: "wed", label: "Wednesday" },
  { value: "thu", label: "Thursday" },
  { value: "fri", label: "Friday" },
  { value: "sat", label: "Saturday" },
  { value: "sun", label: "Sunday" },
];

export const ROLE_LEVELS = values(roleLevels);
export const CAREER_OBJECTIVES = values(careerObjectives);
export const AI_EXPERIENCES = values(aiExperiences);
export const TECHNICAL_EXPERIENCES = values(technicalExperiences);
export const CODING_PREFERENCES = values(codingPreferences);
export const WEEKDAYS = values(weekdays);

export function labelOf<T extends string>(options: readonly Option<T>[], value: T | null | undefined): string {
  return options.find((option) => option.value === value)?.label ?? "Not answered";
}

export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}
