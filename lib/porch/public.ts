import { sameEmail } from "lib/auth/email";

/**
 * Public shapes for Porch updates and comments.
 *
 * Rows in `porch`, `porch-comments` and `comments` still store the author's
 * email, and Porch likes are stored as an array of emails. Until the database
 * moves to user IDs (docs/slavo-3.0/12-phase-01a-implementation-report.md §6),
 * the server reads those columns and returns only these shapes, so no email
 * leaves the server through the app's own pages and API routes.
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

export interface PorchRow {
  new_id: string | number;
  created_at: string;
  text?: string | null;
  source?: string | null;
  email?: string | null;
  likes?: unknown;
}

/** Columns the server reads. Never select these from the browser. */
export const PORCH_SERVER_COLUMNS = "new_id, created_at, text, source, email, likes";

export function likeList(likes: unknown): string[] {
  return Array.isArray(likes) ? likes.filter((value): value is string => typeof value === "string") : [];
}

export function toPublicPorch(row: PorchRow, viewerEmail?: string | null): PublicPorch {
  const likes = likeList(row.likes);
  return {
    new_id: String(row.new_id),
    created_at: row.created_at,
    text: row.text ?? "",
    source: row.source ?? "",
    likesCount: likes.length,
    likedByMe: !!viewerEmail && likes.some((email) => sameEmail(email, viewerEmail)),
    isMine: sameEmail(row.email, viewerEmail),
  };
}

/** Adds or removes the viewer's like. Returns the new list. */
export function toggleLike(likes: unknown, viewerEmail: string): string[] {
  const list = likeList(likes);
  const liked = list.some((email) => sameEmail(email, viewerEmail));
  return liked ? list.filter((email) => !sameEmail(email, viewerEmail)) : [...list, viewerEmail];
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
  userInfo?: string | null;
}

export const COMMENT_SERVER_COLUMNS = "id, message, sourceId, created_at, userInfo";

export function toPublicComment(row: CommentRow, viewerEmail?: string | null): PublicComment {
  return {
    id: String(row.id),
    message: row.message ?? "",
    sourceId: String(row.sourceId ?? ""),
    created_at: row.created_at ?? null,
    isMine: sameEmail(row.userInfo, viewerEmail),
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
