import type { Profession, SkillRef } from "./types";

/** Bumped whenever academies, tracks, skills or availability change. */
export const CATALOG_VERSION = "2026-12-17.1";

/** Onboarding professions (03 §2.2). */
export const professions: Profession[] = [
  { id: "marketing", label: "Marketing" },
  { id: "finance_accounting", label: "Finance and accounting" },
  { id: "sales", label: "Sales" },
  { id: "human_resources", label: "Human resources" },
  { id: "project_management", label: "Project management" },
  { id: "business_owner", label: "Business owners" },
  { id: "content_creator", label: "Content creators" },
  { id: "data_analysis", label: "Data analysis" },
  { id: "operations", label: "Operations" },
  { id: "customer_support", label: "Customer support" },
  { id: "education", label: "Education" },
  { id: "healthcare_admin", label: "Healthcare administration" },
  { id: "software_engineering", label: "Software engineering" },
  { id: "it_operations", label: "IT operations" },
  { id: "design", label: "Design" },
  { id: "student", label: "Students" },
  { id: "career_changer", label: "Career changers" },
  { id: "other", label: "Other professionals" },
];

/**
 * Skills referenced as track prerequisites. This is the entry layer of the
 * shared skill graph (04 §2); the full graph arrives with the curriculum engine.
 */
export const skills: SkillRef[] = [
  { id: "ai.limits", title: "What AI can and cannot do", requiresCoding: false },
  { id: "ai.verify-claims", title: "Verify AI-generated claims", requiresCoding: false },
  { id: "ai.prompt-structure", title: "Structure a clear prompt", requiresCoding: false },
  { id: "data.confidentiality", title: "Protect confidential information", requiresCoding: false },
  { id: "data.spreadsheet-basics", title: "Work with spreadsheets", requiresCoding: false },
  { id: "mkt.marketing-fundamentals", title: "Marketing fundamentals", requiresCoding: false },
  { id: "auto.identify-repetitive-work", title: "Identify repetitive work", requiresCoding: false },
  { id: "auto.map-a-workflow", title: "Map an existing workflow", requiresCoding: false },
  { id: "auto.triggers-actions", title: "Triggers, actions and conditions", requiresCoding: false },
  { id: "career.goal-setting", title: "Set a concrete career goal", requiresCoding: false },
  { id: "comms.professional-writing", title: "Clear professional writing", requiresCoding: false },
  { id: "dev.computer-basics", title: "Files, browsers and installing software", requiresCoding: false },
  { id: "dev.programming-fundamentals", title: "Programming fundamentals in one language", requiresCoding: true },
  { id: "web.fundamentals", title: "HTML, CSS and JavaScript basics", requiresCoding: true },
  { id: "dev.version-control", title: "Version control with Git", requiresCoding: true },
];
