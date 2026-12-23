/**
 * What the browser may see about a Free Resources entry (Phase 02B.1, hardened schema). The
 * submitter and the people who liked it stay in the database, which grants only these
 * display columns; the like count (`like`) is kept by the database from `source_likes`.
 * A signed-in viewer learns only whether they liked it themselves.
 */
export interface PublicSource {
  id: number;
  text: string;
  source: string;
  category: string | null;
  likesCount: number;
  likedByMe: boolean;
}

export const SOURCE_PUBLIC_COLUMNS = "id, created_at, text, source, category, like";

interface SourceRow {
  id: number | string;
  text?: string | null;
  source?: string | null;
  category?: string | null;
  like?: number | null;
}

export const SOURCE_PUBLIC_KEYS = ["id", "text", "source", "category", "likesCount", "likedByMe"] as const;

export function toPublicSource(row: SourceRow, likedByMe = false): PublicSource {
  return {
    id: Number(row.id),
    text: row.text ?? "",
    source: row.source ?? "",
    category: row.category ?? null,
    likesCount: Math.max(0, Number(row.like ?? 0)),
    likedByMe,
  };
}
