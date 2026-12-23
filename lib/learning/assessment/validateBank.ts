/**
 * Bank and blueprint integrity checks. Pure (the bank is passed in), so unit
 * tests can run them against the real bank and against broken fixtures.
 */
import { professions, skills } from "../catalog/reference";
import { tracks } from "../catalog/tracks";
import { blueprintSize, MAX_ITEMS, MIN_ITEMS } from "./blueprints";
import type { AssessmentItem, Blueprint } from "./types";

export function validateBank(bank: readonly AssessmentItem[], blueprints: Record<string, Blueprint>): string[] {
  const problems: string[] = [];
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  const trackIds = new Set(tracks.map((track) => track.id));
  const professionIds = new Set<string>(professions.map((profession) => profession.id));
  const seen = new Set<string>();

  for (const item of bank) {
    const where = `item ${item.id}`;
    if (seen.has(item.id)) problems.push(`Duplicate ${where}`);
    seen.add(item.id);
    if (!/^[a-z0-9.-]{3,64}$/.test(item.id)) problems.push(`Bad id on ${where}`);
    if (item.skillIds.length < 1 || item.skillIds.length > 2) problems.push(`${where} must measure 1–2 skills`);
    for (const id of item.skillIds) {
      const skill = skillById.get(id);
      if (!skill) problems.push(`Unknown skill on ${where}: ${id}`);
      else if (skill.requiresCoding && !item.requiresCoding) problems.push(`${where} measures coding skill ${id} without requiresCoding`);
    }
    if (item.tracks !== "*") for (const id of item.tracks) if (!trackIds.has(id)) problems.push(`Unknown track on ${where}: ${id}`);
    if (item.professions !== "*") for (const id of item.professions) if (!professionIds.has(id)) problems.push(`Unknown profession on ${where}: ${id}`);
    if (item.options.length < 3 || item.options.length > 4) problems.push(`${where} needs 3–4 options`);
    if (new Set(item.options.map((option) => option.id)).size !== item.options.length) problems.push(`Duplicate option id on ${where}`);
    if (new Set(item.options.map((option) => option.label)).size !== item.options.length) problems.push(`Duplicate option label on ${where}`);
    if (!item.options.some((option) => option.id === item.answerKey)) problems.push(`Answer key not an option on ${where}`);
    if (!item.prompt.trim() || item.prompt.length > 400) problems.push(`Bad prompt length on ${where}`);
    if (!item.feedback.trim()) problems.push(`No feedback on ${where}`);
  }

  for (const [trackId, blueprint] of Object.entries(blueprints)) {
    const where = `blueprint ${trackId}`;
    const track = tracks.find((entry) => entry.id === trackId);
    if (!track) problems.push(`${where}: unknown track`);
    if (blueprint.trackId !== trackId) problems.push(`${where}: trackId mismatch`);
    const size = blueprintSize(blueprint);
    if (size.min < MIN_ITEMS || size.max > MAX_ITEMS) problems.push(`${where}: size ${size.min}–${size.max} is outside ${MIN_ITEMS}–${MAX_ITEMS}`);
    if (track?.coding.level === "none" && blueprint.pools.technical > 0) problems.push(`${where}: technical items on a no-code track`);
    for (const id of [...blueprint.focusSkills, ...blueprint.safetySkills]) {
      const skill = skillById.get(id);
      if (!skill) problems.push(`${where}: unknown skill ${id}`);
      else if (skill.requiresCoding && track?.coding.level !== "required") problems.push(`${where}: coding skill ${id} on a track that doesn't require code`);
    }
    for (const id of blueprint.safetySkills) {
      if (!skillById.get(id)?.safety) problems.push(`${where}: ${id} is not a safety skill`);
      if (!blueprint.focusSkills.includes(id)) problems.push(`${where}: safety skill ${id} missing from focus skills`);
      const measured = bank.some((item) => item.skillIds.includes(id) && (item.tracks === "*" || item.tracks.includes(trackId)) && item.professions === "*");
      if (!measured) problems.push(`${where}: no all-profession item measures safety skill ${id}`);
    }
  }
  return problems;
}
