/**
 * "Help me choose" (03 §2.3): a deterministic rules table from career
 * objective, coding preference and profession to one track. The first
 * matching rule wins. The result always says whether the recommended track's
 * placement check is ready, and offers only *related* ready assessments as
 * alternatives, never an unrelated track.
 */
import { isAssessmentReady } from "../assessment/readiness";
import type { CareerObjective, CodingPreference } from "../onboarding/options";
import { tracks } from "./tracks";
import type { ProfessionId, Track } from "./types";

export interface RecommendInput {
  objective: CareerObjective;
  codingPreference: CodingPreference;
  profession: ProfessionId;
}

interface Rule {
  id: string;
  objectives: CareerObjective[] | "*";
  coding: CodingPreference[] | "*";
  professions: ProfessionId[] | "*";
  trackId: string;
  reason: string;
}

const CODERS: CodingPreference[] = ["want_to_learn_code", "already_code"];
const NON_CODERS: CodingPreference[] = ["no_code", "open_to_low_code"];
const IN_ROLE: CareerObjective[] = ["use_ai_in_current_role", "get_promoted", "change_role"];

/** Profession-specific AI tracks for learners applying AI in their role. */
const professionTracks: [ProfessionId, string, string][] = [
  ["marketing", "ai-for-marketing", "It applies AI to research, content, campaigns and analytics, the core of marketing work."],
  ["content_creator", "ai-for-content-creators", "It covers ideation, scripting, editing and repurposing, with rights and disclosure."],
  ["finance_accounting", "ai-for-finance", "It covers reconciliation, reporting and analysis with the controls finance work needs."],
  ["sales", "ai-for-sales", "It covers prospect research, outreach and call preparation."],
  ["human_resources", "ai-for-hr", "It covers job design, fair screening, onboarding and privacy."],
  ["project_management", "ai-for-project-management", "It covers planning, status reporting, risk and stakeholder updates."],
  ["business_owner", "ai-for-business-owners", "It helps you decide where AI fits in your operations and costs."],
  ["data_analysis", "ai-for-data-analysis", "It covers AI-assisted analysis and visualization, with optional SQL or Python."],
];

export const recommendationRules: Rule[] = [
  { id: "interest", objectives: ["personal_interest"], coding: "*", professions: "*", trackId: "ai-from-zero", reason: "You're exploring AI, and AI From Zero is the safe, practical starting point." },
  {
    id: "developer-in-role",
    objectives: IN_ROLE,
    coding: ["already_code"],
    professions: ["software_engineering", "it_operations"],
    trackId: "ai-for-software-engineers",
    reason: "You already code, so the most useful next step is working well with AI coding assistants.",
  },
  ...professionTracks.map(([profession, trackId, reason]): Rule => ({ id: `in-role-${profession}`, objectives: IN_ROLE, coding: "*", professions: [profession], trackId, reason })),
  { id: "in-role-any", objectives: IN_ROLE, coding: "*", professions: "*", trackId: "ai-for-productivity", reason: "It applies AI to the writing, research and meetings every role involves." },
  { id: "automate-coder", objectives: ["automate_my_work"], coding: ["already_code"], professions: "*", trackId: "ai-automation-agents", reason: "You already code, so you can automate with APIs, LLM applications and agents." },
  {
    id: "automate",
    objectives: ["automate_my_work"],
    coding: "*",
    professions: "*",
    trackId: "automate-your-workflow",
    reason: "It teaches a step-by-step method for automating repetitive work, no-code by default with optional code levels.",
  },
  { id: "tech-data", objectives: ["move_into_tech"], coding: CODERS, professions: ["data_analysis"], trackId: "python", reason: "Python is the most common first language for data work." },
  { id: "tech-builder", objectives: ["move_into_tech"], coding: ["already_code"], professions: "*", trackId: "build-and-launch", reason: "You already code, so shipping a real product is the strongest next step for a portfolio." },
  { id: "tech-learner", objectives: ["move_into_tech"], coding: ["want_to_learn_code"], professions: "*", trackId: "javascript", reason: "JavaScript is the language of the web and a practical first language for a technical career." },
  { id: "tech-no-code", objectives: ["move_into_tech"], coding: NON_CODERS, professions: "*", trackId: "no-code-low-code-automation", reason: "Building automations with visual tools is a technical career route that doesn't require programming." },
  { id: "remote", objectives: ["work_remotely"], coding: "*", professions: "*", trackId: "remote-career-launch", reason: "It covers finding, applying for and succeeding in remote roles." },
  { id: "freelance", objectives: ["start_freelancing"], coding: "*", professions: "*", trackId: "freelancing-in-tech", reason: "It covers pricing, proposals and finding clients." },
  { id: "business-owner", objectives: ["start_or_grow_business"], coding: "*", professions: ["business_owner"], trackId: "ai-for-business-owners", reason: "It helps you decide where AI fits in your operations and costs." },
  { id: "business", objectives: ["start_or_grow_business"], coding: "*", professions: "*", trackId: "digital-entrepreneurship", reason: "It covers turning a skill into a first digital offer." },
];

export const FALLBACK_TRACK_ID = "ai-from-zero";

const matches = <T extends string>(allowed: T[] | "*", value: T) => allowed === "*" || allowed.includes(value);

export interface Recommendation {
  track: Track;
  ruleId: string;
  reason: string;
  assessmentReady: boolean;
  /** Ready assessments related to the recommendation (empty if none are relevant). */
  alternatives: { track: Track; why: string }[];
}

function trackById(id: string): Track {
  const track = tracks.find((entry) => entry.id === id);
  if (!track) throw new Error(`Recommendation rule points to unknown track ${id}`);
  return track;
}

/** Why a ready track is relevant to this learner and recommendation, or null if it isn't. */
function relevance(candidate: Track, recommended: Track, input: RecommendInput): string | null {
  if (candidate.id === recommended.id) return null;
  if (candidate.professions !== "*" && candidate.professions.includes(input.profession)) return "It is written for your profession.";
  const buildsOnAiFoundations = recommended.prerequisiteSkills.some((id) => id.startsWith("ai.")) || recommended.id === FALLBACK_TRACK_ID;
  if (candidate.id === FALLBACK_TRACK_ID && (buildsOnAiFoundations || recommended.academyId === "ai-for-everyone")) {
    return `${recommended.name} builds on the AI foundations that AI From Zero covers.`;
  }
  return null;
}

export function recommendTrack(input: RecommendInput): Recommendation {
  const rule = recommendationRules.find(
    (entry) => matches(entry.objectives, input.objective) && matches(entry.coding, input.codingPreference) && matches(entry.professions, input.profession),
  );
  const track = trackById(rule?.trackId ?? FALLBACK_TRACK_ID);
  const alternatives = tracks
    .filter((candidate) => isAssessmentReady(candidate.id))
    .map((candidate) => ({ track: candidate, why: relevance(candidate, track, input) }))
    .filter((entry): entry is { track: Track; why: string } => entry.why !== null);
  return {
    track,
    ruleId: rule?.id ?? "fallback",
    reason: rule?.reason ?? "AI From Zero is the safe, practical starting point for any AI track.",
    assessmentReady: isAssessmentReady(track.id),
    alternatives,
  };
}
