/**
 * Skill-graph and template validation (04 §2.2). Pure; runs in tests and can
 * run at build time. Returns problems as plain strings so a failing test
 * lists every one at once.
 */
import type { CodingLevel } from "../catalog/types";
import type { CurriculumTemplate, SkillNode } from "./types";

/** Hard prerequisites reachable from `id` (not including `id`). */
export function prerequisiteClosure(id: string, byId: ReadonlyMap<string, SkillNode>): Set<string> {
  const seen = new Set<string>();
  const stack = [...(byId.get(id)?.prerequisites ?? [])];
  while (stack.length) {
    const next = stack.pop() as string;
    if (seen.has(next)) continue;
    seen.add(next);
    stack.push(...(byId.get(next)?.prerequisites ?? []));
  }
  return seen;
}

/** Returns the cycle as a list of IDs, or null if the graph is acyclic. */
export function findCycle(graph: readonly SkillNode[]): string[] | null {
  const byId = new Map(graph.map((skill) => [skill.id, skill]));
  const state = new Map<string, "visiting" | "done">();
  const path: string[] = [];
  const visit = (id: string): string[] | null => {
    if (state.get(id) === "done") return null;
    if (state.get(id) === "visiting") return [...path.slice(path.indexOf(id)), id];
    state.set(id, "visiting");
    path.push(id);
    for (const next of byId.get(id)?.prerequisites ?? []) {
      const cycle = visit(next);
      if (cycle) return cycle;
    }
    path.pop();
    state.set(id, "done");
    return null;
  };
  for (const skill of graph) {
    const cycle = visit(skill.id);
    if (cycle) return cycle;
  }
  return null;
}

/**
 * Orders skills so every hard prerequisite comes first (stable Kahn's
 * algorithm). `rank` breaks ties: lower comes first, then the input order.
 * Prerequisites outside `ids` are ignored.
 */
export function topologicalOrder(ids: readonly string[], byId: ReadonlyMap<string, SkillNode>, rank: (id: string) => number = () => 0): string[] {
  const members = new Set(ids);
  const position = new Map(ids.map((id, index) => [id, index]));
  const indegree = new Map(ids.map((id) => [id, 0]));
  const dependents = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const id of ids) {
    for (const prerequisite of byId.get(id)?.prerequisites ?? []) {
      if (!members.has(prerequisite)) continue;
      indegree.set(id, (indegree.get(id) ?? 0) + 1);
      dependents.get(prerequisite)?.push(id);
    }
  }
  const compare = (a: string, b: string) => rank(a) - rank(b) || (position.get(a) ?? 0) - (position.get(b) ?? 0);
  const ready = ids.filter((id) => indegree.get(id) === 0).sort(compare);
  const order: string[] = [];
  while (ready.length) {
    const next = ready.shift() as string;
    order.push(next);
    for (const dependent of dependents.get(next) ?? []) {
      indegree.set(dependent, (indegree.get(dependent) ?? 0) - 1);
      if (indegree.get(dependent) === 0) {
        ready.push(dependent);
        ready.sort(compare);
      }
    }
  }
  if (order.length !== ids.length) throw new Error("Cycle in skill graph");
  return order;
}

export interface GraphContext {
  /** Lesson IDs that exist. */
  lessonIds: readonly string[];
  /** Catalog skill refs, to keep shared IDs consistent. */
  catalogSkills: readonly { id: string; title: string; requiresCoding: boolean; safety?: boolean }[];
}

export function validateSkillGraph(graph: readonly SkillNode[], context: GraphContext): string[] {
  const problems: string[] = [];
  const byId = new Map<string, SkillNode>();
  for (const skill of graph) {
    if (byId.has(skill.id)) problems.push(`Duplicate skill ${skill.id}`);
    byId.set(skill.id, skill);
  }
  const lessons = new Set(context.lessonIds);
  for (const skill of graph) {
    if (!/^[a-z]+\.[a-z0-9-]+$/.test(skill.id)) problems.push(`Bad skill ID ${skill.id}`);
    if (!skill.objectives.length) problems.push(`${skill.id} has no objectives`);
    if (!skill.completion.length) problems.push(`${skill.id} has no completion criteria`);
    if (!skill.practice || !skill.assessment || !skill.safety.guidance) problems.push(`${skill.id} is missing practice, assessment or safety guidance`);
    for (const [key, value] of Object.entries(skill.minutes)) {
      if (!Number.isInteger(value) || value <= 0 || value % 5 !== 0) problems.push(`${skill.id} ${key} minutes must be a positive multiple of 5`);
    }
    if (skill.minutes.review > skill.minutes.learn) problems.push(`${skill.id} review is longer than the full lesson`);
    for (const prerequisite of skill.prerequisites) {
      const target = byId.get(prerequisite) ?? graph.find((entry) => entry.id === prerequisite);
      if (!target) problems.push(`${skill.id} requires missing skill ${prerequisite}`);
      else if (!skill.requiresCoding && target.requiresCoding) problems.push(`${skill.id} is no-code but requires coding skill ${prerequisite}`);
      if (prerequisite === skill.id) problems.push(`${skill.id} requires itself`);
    }
    for (const resource of skill.resources) {
      if (resource.kind === "lesson" && !lessons.has(resource.lessonId)) problems.push(`${skill.id} links missing lesson ${resource.lessonId}`);
    }
    const catalog = context.catalogSkills.find((entry) => entry.id === skill.id);
    if (catalog) {
      if (catalog.title !== skill.title) problems.push(`${skill.id} title differs from the catalog`);
      if (catalog.requiresCoding !== skill.requiresCoding) problems.push(`${skill.id} coding flag differs from the catalog`);
      if (Boolean(catalog.safety) !== skill.safety.essential) problems.push(`${skill.id} safety flag differs from the catalog`);
    }
  }
  // Coding conflicts through longer chains, not just direct edges.
  for (const skill of graph.filter((entry) => !entry.requiresCoding)) {
    for (const ancestor of prerequisiteClosure(skill.id, byId)) {
      if (byId.get(ancestor)?.requiresCoding) problems.push(`${skill.id} is no-code but depends on coding skill ${ancestor}`);
    }
  }
  const cycle = findCycle(graph);
  if (cycle) problems.push(`Cycle: ${cycle.join(" → ")}`);
  return problems;
}

export interface TemplateContext {
  graph: readonly SkillNode[];
  trackCodingLevel: (trackId: string) => CodingLevel | undefined;
  trackDurations: (trackId: string) => readonly number[];
  trackOutcomes: (trackId: string) => readonly string[];
  /** Skills every plan for the track must contain (universal safety + the track's safety skills). */
  essentialSkills: (trackId: string) => readonly string[];
}

export function validateTemplate(template: CurriculumTemplate, context: TemplateContext): string[] {
  const problems: string[] = [];
  const where = `${template.id}`;
  const byId = new Map(context.graph.map((skill) => [skill.id, skill]));
  const level = context.trackCodingLevel(template.trackId);
  if (!level) return [`${where}: unknown track ${template.trackId}`];
  if (!context.trackDurations(template.trackId).includes(template.durationMonths)) problems.push(`${where}: ${template.durationMonths} months isn't a catalog duration for the track`);
  if (template.months.length !== template.durationMonths) problems.push(`${where}: has ${template.months.length} months for a ${template.durationMonths}-month plan`);
  if (!template.version.startsWith(`${template.id}.tpl.`)) problems.push(`${where}: version must start with ${template.id}.tpl.`);

  const monthOf = new Map<string, number>();
  template.months.forEach((month, index) => {
    if (!month.milestone || !month.objective || !month.completion.length) problems.push(`${where} month ${index + 1}: missing milestone, objective or completion criteria`);
    for (const entry of month.skills) {
      if (monthOf.has(entry.id)) problems.push(`${where}: ${entry.id} appears twice`);
      monthOf.set(entry.id, index);
    }
  });
  const capstones = template.months.filter((month) => month.capstone);
  if (capstones.length !== 1 || !template.months[template.months.length - 1].capstone) problems.push(`${where}: exactly one capstone, in the final month`);

  for (const [skillId, monthIndex] of monthOf) {
    const skill = byId.get(skillId);
    if (!skill) {
      problems.push(`${where}: unknown skill ${skillId}`);
      continue;
    }
    if (level === "none" && skill.requiresCoding) problems.push(`${where}: no-code track includes coding skill ${skillId}`);
    for (const prerequisite of skill.prerequisites) {
      const prerequisiteMonth = monthOf.get(prerequisite);
      if (prerequisiteMonth === undefined) problems.push(`${where}: ${skillId} needs ${prerequisite}, which isn't in the template`);
      else if (prerequisiteMonth > monthIndex) problems.push(`${where}: ${skillId} (month ${monthIndex + 1}) comes before its prerequisite ${prerequisite} (month ${prerequisiteMonth + 1})`);
    }
  }
  // A reduced plan drops electives, so no core skill may depend on an elective.
  const priority = new Map(template.months.flatMap((month) => month.skills.map((entry) => [entry.id, entry.priority] as const)));
  for (const [skillId, value] of priority) {
    if (value !== "core") continue;
    for (const ancestor of prerequisiteClosure(skillId, byId)) {
      if (priority.get(ancestor) === "elective") problems.push(`${where}: core skill ${skillId} depends on elective ${ancestor}`);
    }
  }
  for (const essential of context.essentialSkills(template.trackId)) {
    if (priority.get(essential) !== "core" || monthOf.get(essential) !== 0) problems.push(`${where}: essential skill ${essential} must be core in month 1`);
  }
  template.months.forEach((month, index) => {
    for (const project of [month.project, month.capstone].filter(Boolean)) {
      for (const skillId of project?.skills ?? []) {
        const at = monthOf.get(skillId);
        if (at === undefined) problems.push(`${where}: project ${project?.id} uses ${skillId}, which isn't in the template`);
        else if (at > index) problems.push(`${where}: project ${project?.id} in month ${index + 1} uses ${skillId} from a later month`);
      }
      if (!project?.requirements.length || !project.completion.length) problems.push(`${where}: project ${project?.id} needs requirements and completion criteria`);
      if (project && (project.minutes <= 0 || project.minutes % 5 !== 0)) problems.push(`${where}: project ${project.id} minutes must be a positive multiple of 5`);
    }
  });
  const outcomes = context.trackOutcomes(template.trackId);
  for (const outcome of outcomes) {
    const linked = template.outcomeSkills[outcome];
    if (!linked?.length) problems.push(`${where}: track outcome "${outcome}" isn't mapped to skills`);
    for (const skillId of linked ?? []) if (!monthOf.has(skillId)) problems.push(`${where}: outcome skill ${skillId} isn't in the template`);
  }
  for (const outcome of Object.keys(template.outcomeSkills)) if (!outcomes.includes(outcome)) problems.push(`${where}: "${outcome}" isn't a track outcome`);
  return problems;
}
