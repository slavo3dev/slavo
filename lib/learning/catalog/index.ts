import { academies } from "./academies";
import { CATALOG_VERSION, professions, skills } from "./reference";
import { plannedAdditions } from "./roadmap";
import { tracks } from "./tracks";
import type { Academy, Availability, CodingLevel, Track } from "./types";

export * from "./types";
export { academies, tracks, professions, skills, plannedAdditions, CATALOG_VERSION };

/** Public labels for availability (07 §3.4). Text, never color alone. */
export const availabilityLabel: Record<Availability, string> = {
  available: "Available",
  preview: "Preview: progress not saved",
  planned: "Coming soon",
};

export const codingLabel: Record<CodingLevel, string> = {
  none: "No code",
  optional: "Code optional",
  required: "Coding required",
};

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

export function listAcademies(): Academy[] {
  return [...academies].sort(byPosition);
}

export function getAcademy(slug: string): Academy | undefined {
  return academies.find((academy) => academy.slug === slug);
}

export function getAcademyById(id: string): Academy | undefined {
  return academies.find((academy) => academy.id === id);
}

export function getTrack(slug: string): Track | undefined {
  return tracks.find((track) => track.slug === slug);
}

export function getTrackById(id: string): Track | undefined {
  return tracks.find((track) => track.id === id);
}

/** Tracks whose home is this academy. */
export function tracksForAcademy(academyId: string): Track[] {
  return tracks.filter((track) => track.academyId === academyId).sort(byPosition);
}

/** Tracks from other academies that this academy also lists. */
export function crossListedTracks(academyId: string): Track[] {
  return tracks.filter((track) => track.crossListedIn?.some((id) => id === academyId)).sort(byPosition);
}

export function plannedAdditionsFor(academyId: string) {
  return plannedAdditions.filter((addition) => addition.academyId === academyId);
}

export function professionLabels(track: Track): string[] {
  if (track.professions === "*") return ["All professions"];
  const ids = track.professions;
  return professions.filter((profession) => ids.includes(profession.id)).map((profession) => profession.label);
}

export function skillTitle(id: string): string {
  return skills.find((skill) => skill.id === id)?.title ?? id;
}

/** Summary of coding levels across an academy's tracks, for academy pages. */
export function academyCodingSummary(academyId: string): string {
  const levels = new Set(tracksForAcademy(academyId).map((track) => track.coding.level));
  if (levels.size === 1) {
    const [only] = [...levels];
    return only === "none" ? "No code in any track." : only === "required" ? "Every track involves writing code." : "Code is optional in every track.";
  }
  if (!levels.has("required")) return "No code required. Some tracks offer optional code exercises.";
  if (!levels.has("none") && !levels.has("optional")) return "Every track involves writing code.";
  return "Some tracks need no code; others require it. Each track says which.";
}

/**
 * Catalog integrity checks. Returns a list of problems (empty when valid).
 * Used by unit tests; cheap enough to run anywhere.
 */
export function validateCatalog(): string[] {
  const problems: string[] = [];
  const academyIds = new Set(academies.map((academy) => academy.id));
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  const professionIds = new Set(professions.map((profession) => profession.id));

  const unique = (label: string, values: string[]) => {
    const seen = new Set<string>();
    for (const value of values) {
      if (seen.has(value)) problems.push(`Duplicate ${label}: ${value}`);
      seen.add(value);
    }
  };
  unique("academy id", academies.map((a) => a.id));
  unique("academy slug", academies.map((a) => a.slug));
  unique("track id", tracks.map((t) => t.id));
  unique("track slug", tracks.map((t) => t.slug));
  unique("skill id", skills.map((s) => s.id));

  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  for (const academy of academies) {
    if (!slugPattern.test(academy.slug)) problems.push(`Bad academy slug: ${academy.slug}`);
    if (academy.catalogVersion !== CATALOG_VERSION) problems.push(`Stale catalog version on academy ${academy.id}`);
    if (!tracks.some((track) => track.academyId === academy.id)) problems.push(`Academy without tracks: ${academy.id}`);
  }

  for (const track of tracks) {
    const where = `track ${track.id}`;
    if (!slugPattern.test(track.slug)) problems.push(`Bad slug on ${where}`);
    if (!academyIds.has(track.academyId)) problems.push(`Unknown academy on ${where}: ${track.academyId}`);
    if (track.catalogVersion !== CATALOG_VERSION) problems.push(`Stale catalog version on ${where}`);
    if (!track.levels.beginner && !track.levels.intermediate) problems.push(`No level supported on ${where}`);
    if (!track.durationsMonths.length) problems.push(`No durations on ${where}`);
    if (track.durationsMonths.some((months) => ![3, 6, 9, 12].includes(months))) problems.push(`Unsupported duration on ${where}`);
    if (new Set(track.durationsMonths).size !== track.durationsMonths.length) problems.push(`Duplicate duration on ${where}`);
    if (track.outcomes.length < 3) problems.push(`Fewer than 3 outcomes on ${where}`);
    if (!track.exampleProjects.length) problems.push(`No example projects on ${where}`);
    if (track.professions !== "*") {
      if (!track.professions.length) problems.push(`Empty professions on ${where}`);
      for (const id of track.professions) if (!professionIds.has(id)) problems.push(`Unknown profession on ${where}: ${id}`);
    }
    for (const id of track.prerequisiteSkills) {
      const skill = skillById.get(id);
      if (!skill) problems.push(`Unknown prerequisite skill on ${where}: ${id}`);
      else if (track.coding.level !== "required" && skill.requiresCoding) problems.push(`Non-coding ${where} requires coding skill ${id}`);
    }
    if (track.coding.level === "required" && track.audience.type === "non_technical") problems.push(`Coding-required ${where} marked non-technical`);
    if (track.coding.level === "none" && track.audience.type === "technical") problems.push(`No-code ${where} marked technical`);

    const { status, preview } = track.availability;
    if (status === "preview" && !preview) problems.push(`Preview ${where} has no preview link`);
    if (status !== "preview" && preview) problems.push(`Non-preview ${where} has a preview link`);
    if (preview && !preview.href.startsWith("/")) problems.push(`Preview link on ${where} is not a site path`);
    for (const id of track.crossListedIn ?? []) {
      if (!academyIds.has(id)) problems.push(`Unknown cross-listing academy on ${where}: ${id}`);
      if (id === track.academyId) problems.push(`${where} is cross-listed in its own academy`);
    }
  }

  const trackIds = new Set(tracks.map((track) => track.id));
  const slugs = new Set(tracks.map((track) => track.slug));
  for (const addition of plannedAdditions) {
    const where = `planned addition ${addition.proposedSlug}`;
    if (!slugPattern.test(addition.proposedSlug)) problems.push(`Bad slug on ${where}`);
    if (slugs.has(addition.proposedSlug) || trackIds.has(addition.proposedSlug)) problems.push(`${where} collides with an existing track`);
    if (!academyIds.has(addition.academyId)) problems.push(`Unknown academy on ${where}`);
    for (const id of addition.coveredTodayBy) if (!trackIds.has(id)) problems.push(`Unknown covering track on ${where}: ${id}`);
  }

  return problems;
}
