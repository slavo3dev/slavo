/**
 * Microlearning session formats (Phase 01D). Platform-independent and
 * client-safe: no React, Next.js or React Native imports, so web and mobile
 * clients share the same definitions.
 *
 * Every regular session follows Learn → Practice → Recall → Reflect. The
 * allocations are educational defaults, not quotas: a day may spend more of
 * its time practising or on a project, but never more than the session.
 */
export type SessionMinutes = 12 | 24 | 45;
export const SESSION_MINUTES: readonly SessionMinutes[] = [12, 24, 45];
/** No required daily microlearning work may exceed this. */
export const MAX_SESSION_MINUTES = 45;

export type SessionStage = "learn" | "practice" | "recall" | "reflect";
export const SESSION_STAGES: readonly SessionStage[] = ["learn", "practice", "recall", "reflect"];

export interface SessionFormat {
  minutes: SessionMinutes;
  name: string;
  description: string;
  /** Default minutes per stage; they add up to `minutes`. */
  allocation: Record<SessionStage, number>;
}

export const SESSION_FORMATS: Record<SessionMinutes, SessionFormat> = {
  12: { minutes: 12, name: "Daily Focus", description: "One small step every study day.", allocation: { learn: 5, practice: 4, recall: 2, reflect: 1 } },
  24: { minutes: 24, name: "Skill Builder", description: "Learn and practise a skill in one sitting.", allocation: { learn: 9, practice: 9, recall: 4, reflect: 2 } },
  45: { minutes: 45, name: "Deep Learning", description: "Longer practice and project work.", allocation: { learn: 15, practice: 22, recall: 5, reflect: 3 } },
};

export const stageLabels: Record<SessionStage, string> = { learn: "Learn", practice: "Practice", recall: "Recall", reflect: "Reflect" };

export function isSessionMinutes(value: unknown): value is SessionMinutes {
  return typeof value === "number" && (SESSION_MINUTES as readonly number[]).includes(value);
}

/**
 * Maps a legacy "minutes per day" setting (15–120, Phases 01B–01C) to a
 * session format. Longer legacy days become 45-minute sessions, because no
 * required microlearning day exceeds 45 minutes.
 */
export function sessionForLegacyMinutes(dailyMinutes: number): SessionMinutes {
  if (dailyMinutes <= 15) return 12;
  if (dailyMinutes <= 30) return 24;
  return 45;
}
