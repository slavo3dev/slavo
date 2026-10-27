/**
 * Public shapes for Porch updates and comments (Phase 02B.1, hardened schema).
 *
 * The database itself now hides authors: anyone may read only the display columns below,
 * and likes are rows (`porch_likes`) whose count the database keeps on the post. Whether a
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
}

/** Display columns granted to anon and authenticated by migration 0200. */
export const PORCH_PUBLIC_COLUMNS = "new_id, created_at, text, source, like_count";

export interface PorchRow {
  new_id: string | number;
  created_at: string;
  text?: string | null;
  source?: string | null;
  like_count?: number | null;
}

export function toPublicPorch(row: PorchRow, viewer: { mine?: boolean; liked?: boolean } = {}): PublicPorch {
  return {
    new_id: String(row.new_id),
    created_at: row.created_at,
    text: row.text ?? "",
    source: row.source ?? "",
    likesCount: Math.max(0, Number(row.like_count ?? 0)),
    likedByMe: Boolean(viewer.liked),
    isMine: Boolean(viewer.mine),
  };
}

export interface PublicComment {
  id: string;
  message: string;
  sourceId: string;
  created_at: string | null;
  isMine: boolean;
}

export interface CommentRow {
  id: string | number;
  message?: string | null;
  sourceId?: string | number | null;
  created_at?: string | null;
}

/** Display columns granted by migration 0200 (`comments` has no documented `created_at` in production). */
export const PORCH_COMMENT_COLUMNS = "id, message, sourceId, created_at";
export const RESOURCE_COMMENT_COLUMNS = "id, message, sourceId";

export function toPublicComment(row: CommentRow, mine = false): PublicComment {
  return {
    id: String(row.id),
    message: row.message ?? "",
    sourceId: String(row.sourceId ?? ""),
    created_at: row.created_at ?? null,
    isMine: mine,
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
