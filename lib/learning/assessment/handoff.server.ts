import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { BANK_VERSION } from "./bank.server";
import { getBlueprint } from "./blueprints";
import type { AssessmentProfile, Placement, PlacementResult, StartingLevel } from "./types";
import { parseProfile } from "./validate";

/**
 * Signed, time-limited placement handoff (Phase 01C §4).
 *
 * The score endpoint signs the server-computed placement with HMAC-SHA256.
 * The plan endpoint accepts only a token it can verify: right signature, not
 * expired, same track and profile, current blueprint and bank versions, and
 * only skills the blueprint reports on. The browser never supplies a
 * placement the server didn't compute. Nothing is stored: the token travels
 * with the preview in the browser tab and is useless after it expires.
 *
 * Secret: `ASSESSMENT_HANDOFF_SECRET` (at least 32 characters). Without it, a
 * random per-process key is used outside Vercel production, so tokens stop
 * working after a restart or on another instance; Vercel production refuses
 * to sign or verify without the secret.
 */

export const HANDOFF_VERSION = 1;
export const HANDOFF_TTL_SECONDS = 2 * 60 * 60;
const CLOCK_SKEW_SECONDS = 60;
export const MAX_HANDOFF_LENGTH = 2048;

export interface HandoffClaims {
  v: number;
  trackId: string;
  blueprintVersion: string;
  bankVersion: string;
  profile: AssessmentProfile;
  startingLevel: StartingLevel;
  /** skillId → placement, exactly as the server scored it. */
  skills: Record<string, Placement>;
  iat: number;
  exp: number;
}

export type HandoffError = "MISSING_SECRET" | "MALFORMED" | "BAD_SIGNATURE" | "EXPIRED" | "INCOMPATIBLE" | "MISMATCH";

let ephemeral: string | null = null;

function secret(): string | null {
  const configured = process.env.ASSESSMENT_HANDOFF_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.VERCEL_ENV === "production") return null;
  if (!ephemeral) ephemeral = randomBytes(32).toString("hex");
  return ephemeral;
}

const b64url = (input: string) => Buffer.from(input, "utf8").toString("base64url");
const sign = (key: string, payload: string) => createHmac("sha256", key).update(`slavo.placement.v${HANDOFF_VERSION}.${payload}`).digest("base64url");

export function signPlacement(result: PlacementResult, profile: AssessmentProfile, nowSeconds = Math.floor(Date.now() / 1000)): { token: string; expiresAt: string } | { error: "MISSING_SECRET" } {
  const key = secret();
  if (!key) return { error: "MISSING_SECRET" };
  const claims: HandoffClaims = {
    v: HANDOFF_VERSION,
    trackId: result.trackId,
    blueprintVersion: result.blueprintVersion,
    bankVersion: result.bankVersion,
    profile,
    startingLevel: result.startingLevel,
    skills: Object.fromEntries(result.skills.map((skill) => [skill.skillId, skill.placement])),
    iat: nowSeconds,
    exp: nowSeconds + HANDOFF_TTL_SECONDS,
  };
  const payload = b64url(JSON.stringify(claims));
  return { token: `${payload}.${sign(key, payload)}`, expiresAt: new Date(claims.exp * 1000).toISOString() };
}

const PLACEMENTS: readonly Placement[] = ["skip", "review", "learn"];
const LEVELS: readonly StartingLevel[] = ["foundations", "building", "intermediate"];

function sameProfile(a: AssessmentProfile, b: AssessmentProfile): boolean {
  return a.profession === b.profession && a.aiExperience === b.aiExperience && a.technicalExperience === b.technicalExperience && a.codingPreference === b.codingPreference;
}

export function verifyPlacement(
  token: unknown,
  expected: { trackId: string; profile: AssessmentProfile },
  nowSeconds = Math.floor(Date.now() / 1000),
): { ok: true; claims: HandoffClaims } | { ok: false; error: HandoffError } {
  const key = secret();
  if (!key) return { ok: false, error: "MISSING_SECRET" };
  if (typeof token !== "string" || token.length > MAX_HANDOFF_LENGTH || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return { ok: false, error: "MALFORMED" };
  const [payload, signature] = token.split(".");
  const given = new Uint8Array(Buffer.from(signature, "utf8"));
  const wanted = new Uint8Array(Buffer.from(sign(key, payload), "utf8"));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return { ok: false, error: "BAD_SIGNATURE" };

  let claims: HandoffClaims;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { ok: false, error: "MALFORMED" };
  }
  // Signed by us, but checked anyway: a key leak or a bug must not turn into arbitrary input.
  if (typeof claims !== "object" || claims === null || claims.v !== HANDOFF_VERSION || !Number.isInteger(claims.iat) || !Number.isInteger(claims.exp)) return { ok: false, error: "MALFORMED" };
  if (claims.exp <= nowSeconds || claims.iat > nowSeconds + CLOCK_SKEW_SECONDS) return { ok: false, error: "EXPIRED" };
  const profile = parseProfile(claims.profile);
  if (!profile.ok || !LEVELS.includes(claims.startingLevel) || typeof claims.skills !== "object" || claims.skills === null) return { ok: false, error: "MALFORMED" };

  const blueprint = getBlueprint(claims.trackId);
  if (!blueprint || claims.blueprintVersion !== blueprint.version || claims.bankVersion !== BANK_VERSION) return { ok: false, error: "INCOMPATIBLE" };
  const reportable = new Set(blueprint.focusSkills);
  for (const [skillId, placement] of Object.entries(claims.skills)) {
    if (!PLACEMENTS.includes(placement)) return { ok: false, error: "MALFORMED" };
    // Scoring reports focus skills plus any skill an item measured; anything else can't have come from the scorer.
    if (!reportable.has(skillId) && !/^[a-z]+\.[a-z0-9-]+$/.test(skillId)) return { ok: false, error: "MALFORMED" };
  }
  for (const safetySkill of blueprint.safetySkills) if (claims.skills[safetySkill] === "skip") return { ok: false, error: "MALFORMED" };

  if (claims.trackId !== expected.trackId || !sameProfile(profile.value, expected.profile)) return { ok: false, error: "MISMATCH" };
  return { ok: true, claims: { ...claims, profile: profile.value } };
}

/** For tests only: forget the per-process key. */
export function resetEphemeralKeyForTests() {
  ephemeral = null;
}
