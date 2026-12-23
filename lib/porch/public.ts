/**
 * Public shapes for Porch updates and comments (Phase 02B.1, hardened schema).
 *
 * The database itself hides authors' emails and ids: anyone may read only the display
 * columns below, through the public views of migration 0500 (`porch_public`,
 * `porch_comments_public`, `comments_public`). An author shows as their username, else
 * "Community learner" (migration 0600), and with their full email only if they chose to
 * share it. Likes are rows (`porch_likes`) whose count the database keeps on the post. Whether a
 * post or comment is the viewer's own, and whether they liked it, is answered by the
 * learner's own database client (`my_porch_posts`, `my_comment_ids`, their own like rows),
 * never by reading other people's emails or ids.
 */

export interface PublicPorch {
  new_id: string;
  created_at: string;
  text: string;
  source: string;
  likesCount: number;
  /** True only when a verified viewer liked it. */
  likedByMe: boolean;
  /** True only when the verified viewer wrote it. */
  isMine: boolean;
  /** The author's username; null without one (shown as "Community learner"). */
  authorName: string | null;
  /** Only when the author chose to share their email. */
  authorEmail: string | null;
}

/** Public reads: the views of migration 0500, which add the author's display fields. */
export const PORCH_PUBLIC_VIEW = "porch_public";
export const PORCH_PUBLIC_COLUMNS = "new_id, created_at, text, source, like_count, author_name, author_email";
/** What a write on the `porch` table itself may return (the table has no author fields). */
export const PORCH_WRITE_COLUMNS = "new_id";

export interface PorchRow {
  new_id: string | number;
  created_at: string;
  text?: string | null;
  source?: string | null;
  like_count?: number | null;
  author_name?: string | null;
  author_email?: string | null;
}

/** Fallback label for authors without a username, and rows without an account. */
export const UNKNOWN_AUTHOR = "Community learner";

export function toPublicPorch(row: PorchRow, viewer: { mine?: boolean; liked?: boolean } = {}): PublicPorch {
  return {
    new_id: String(row.new_id),
    created_at: row.created_at,
    text: row.text ?? "",
    source: row.source ?? "",
    likesCount: Math.max(0, Number(row.like_count ?? 0)),
    likedByMe: Boolean(viewer.liked),
    isMine: Boolean(viewer.mine),
    authorName: row.author_name ?? null,
    authorEmail: row.author_email ?? null,
  };
}

export interface PublicComment {
  id: string;
  message: string;
  sourceId: string;
  created_at: string | null;
  isMine: boolean;
  authorName: string | null;
  authorEmail: string | null;
}

export interface CommentRow {
  id: string | number;
  message?: string | null;
  sourceId?: string | number | null;
  created_at?: string | null;
  author_name?: string | null;
  author_email?: string | null;
}

/** Public comment views of migration 0500 and their columns (`comments_public` has no `created_at`). */
export const COMMENT_PUBLIC_VIEWS = { "porch-comments": "porch_comments_public", comments: "comments_public" } as const;
export const PORCH_COMMENT_COLUMNS = "id, message, sourceId, created_at, author_name, author_email";
export const RESOURCE_COMMENT_COLUMNS = "id, message, sourceId, author_name, author_email";

export function toPublicComment(row: CommentRow, mine = false): PublicComment {
  return {
    id: String(row.id),
    message: row.message ?? "",
    sourceId: String(row.sourceId ?? ""),
    created_at: row.created_at ?? null,
    isMine: mine,
    authorName: row.author_name ?? null,
    authorEmail: row.author_email ?? null,
  };
}

export const PORCH_TEXT_MAX = 2000;
export const COMMENT_MAX = 2000;

export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 && text.length <= max ? text : null;
}

export function cleanHttpUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Ids from a JSON body: positive integers as strings or numbers, at most `max`. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Uuid ids from a request, lower-cased, unique and bounded. Production keys Porch posts,
 * comments and notifications by uuid (inventory A3); anything else is dropped.
 */
export function cleanUuids(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const ids = value.filter((id): id is string => typeof id === "string" && UUID.test(id)).map((id) => id.toLowerCase());
  return [...new Set(ids)].slice(0, max);
}

/** Positive integer ids (resources, `sources.id` bigint), unique and bounded. */
export function cleanIds(value: unknown, max: number): number[] {
  if (!Array.isArray(value)) return [];
  const ids = value
    .map((id) => (typeof id === "number" ? id : typeof id === "string" && /^\d{1,18}$/.test(id) ? Number(id) : NaN))
    .filter((id) => Number.isSafeInteger(id) && id > 0);
  return [...new Set(ids)].slice(0, max);
}

/** The name shown on a post or comment: "<name> (you)" on the viewer's own. */
export function authorLabel(authorName: string | null | undefined, isMine = false): string {
  const name = authorName || UNKNOWN_AUTHOR;
  return isMine ? `${name} (you)` : name;
}
