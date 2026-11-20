/**
 * How a learner appears on the Porch and in comments (migrations 0500 and 0600): their
 * username, or "Community learner" without one; and their full email only if they choose to
 * share it. No part of an email is shown otherwise (0600 removed the email-name fallback).
 * Pure functions, shared by the API and the page.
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

export interface PublicIdentity {
  username: string | null;
  shareEmail: boolean;
  /** What posts show now: the username, else "Community learner". */
  displayName: string;
}

/** Shown for authors without a username, and for rows without an account. */
export const ANONYMOUS_AUTHOR = "Community learner";

export function displayNameFor(username: string | null | undefined): string {
  return username ? username : ANONYMOUS_AUTHOR;
}
