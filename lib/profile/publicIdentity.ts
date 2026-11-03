/**
 * How a learner appears on the Porch and in comments (migration 0500, owner decision
 * 2026-12-22): their username; without one, the part of their email before the @; and their
 * full email only if they choose to share it. Pure functions, shared by the API and the page.
 */

/** Lower-case letters, digits, dot, dash and underscore; 3–30 characters; starts and ends with a letter or digit. */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/;
export const USERNAME_HINT = "3–30 characters: lower-case letters, numbers, dots, dashes or underscores, starting and ending with a letter or number.";

/**
 * Parses a requested username. Returns the lower-cased name, `null` to clear it (an empty
 * string), or `undefined` when it is invalid. The database enforces the same rule.
 */
export function parseUsername(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const name = value.trim().toLowerCase();
  if (name === "") return null;
  return USERNAME_PATTERN.test(name) ? name : undefined;
}

/** The name shown when a learner has no username: the part of their email before the @. */
export function emailName(email: string | null | undefined): string | null {
  const local = (email ?? "").split("@")[0]?.trim();
  return local ? local : null;
}

export interface PublicIdentity {
  username: string | null;
  shareEmail: boolean;
  /** What posts show now: the username, else the email name. */
  displayName: string | null;
}
