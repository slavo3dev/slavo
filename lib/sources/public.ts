import { sameEmail } from "../auth/email";
import { likeList } from "../porch/public";

/**
 * What the browser may see about a Free Resources entry. The submitter's
 * email and the list of people who liked it stay on the server; viewers get a
 * count and, when signed in, whether they liked it themselves.
 */
export interface PublicSource {
  id: number;
  text: string;
  source: string;
  category: string | null;
  likesCount: number;
  likedByMe: boolean;
}

interface SourceRow {
  id: number | string;
  text?: string | null;
  source?: string | null;
  category?: string | null;
  likes?: unknown;
}

export const SOURCE_PUBLIC_KEYS = ["id", "text", "source", "category", "likesCount", "likedByMe"] as const;

export function toPublicSource(row: SourceRow, viewerEmail?: string | null): PublicSource {
  const likes = likeList(row.likes);
  return {
    id: Number(row.id),
    text: row.text ?? "",
    source: row.source ?? "",
    category: row.category ?? null,
    likesCount: likes.length,
    likedByMe: !!viewerEmail && likes.some((email) => sameEmail(email, viewerEmail)),
  };
}
