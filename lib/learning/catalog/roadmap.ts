import type { PlannedAddition } from "./types";

/**
 * Coverage review against the product vision (Phase 01B). These four role
 * tracks are named in the vision but are not tracks yet: each overlaps an
 * existing language or engineering track, and its scope is decided only once
 * those tracks have curricula. They have no page, assessment or curriculum,
 * and the catalog shows them as "on the roadmap" only.
 */
export const plannedAdditions: PlannedAddition[] = [
  {
    proposedSlug: "frontend-development",
    academyId: "software-engineering",
    name: "Frontend Development",
    summary: "Accessible, responsive interfaces with HTML, CSS, TypeScript and React.",
    coveredTodayBy: ["javascript"],
    status: "Covered in part by JavaScript & Web Development. A dedicated role track follows once that curriculum exists.",
  },
  {
    proposedSlug: "backend-development",
    academyId: "software-engineering",
    name: "Backend Development",
    summary: "APIs, databases, authentication and deployment with Node.js or Python.",
    coveredTodayBy: ["python", "javascript"],
    status: "Covered in part by Python Programming and JavaScript & Web Development. A dedicated role track follows once those curricula exist.",
  },
  {
    proposedSlug: "full-stack-development",
    academyId: "software-engineering",
    name: "Full-Stack Development",
    summary: "One product end to end: interface, API, database, tests and launch.",
    coveredTodayBy: ["javascript", "build-and-launch"],
    status: "Covered in part by JavaScript & Web Development and Build & Launch. Scope to be decided with the frontend and backend tracks.",
  },
  {
    proposedSlug: "ai-engineering",
    academyId: "ai-engineering-automation",
    name: "AI Engineering",
    summary: "LLM applications in production: retrieval, evaluation, cost and reliability.",
    coveredTodayBy: ["ai-automation-agents", "ai-for-software-engineers"],
    status: "Covered in part by AI Automation & Agents. Split out only if that track's scope grows too large.",
  },
];
