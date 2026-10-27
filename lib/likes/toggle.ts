import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Likes as rows (Phase 02B.1): one row per learner and item, written with the learner's own
 * database client, so RLS lets them add or remove only their own like. The database keeps
 * the item's count in step (trigger in migration 0200).
 */
const TARGETS = {
  porch: { likes: "porch_likes", key: "porch_id", parent: "porch", parentKey: "new_id", count: "like_count" },
  source: { likes: "source_likes", key: "source_id", parent: "sources", parentKey: "id", count: "like" },
} as const;

export type LikeResult = { status: "ok"; likesCount: number; likedByMe: boolean } | { status: "not_found" } | { status: "error" };

export async function toggleLike(db: SupabaseClient, kind: keyof typeof TARGETS, id: string | number): Promise<LikeResult> {
  const t = TARGETS[kind];
  const removed = await db.from(t.likes).delete().eq(t.key, id).select(t.key);
  if (removed.error) return { status: "error" };
  const likedByMe = !removed.data?.length;
  if (likedByMe) {
    const added = await db.from(t.likes).insert({ [t.key]: id });
    // 23503: the item doesn't exist. 23505: a parallel request already liked it.
    if (added.error?.code === "23503") return { status: "not_found" };
    if (added.error && added.error.code !== "23505") return { status: "error" };
  }
  const item = await db.from(t.parent).select(t.count).eq(t.parentKey, id).maybeSingle();
  if (item.error) return { status: "error" };
  if (!item.data) return { status: "not_found" };
  return { status: "ok", likesCount: Math.max(0, Number((item.data as Record<string, unknown>)[t.count] ?? 0)), likedByMe };
}

/** Which of `ids` the learner liked (RLS shows them only their own like rows). */
export async function likedIds(db: SupabaseClient, kind: keyof typeof TARGETS, ids: (string | number)[]): Promise<Set<string> | null> {
  if (!ids.length) return new Set();
  const t = TARGETS[kind];
  const { data, error } = await db.from(t.likes).select(t.key).in(t.key, ids);
  if (error) return null;
  return new Set((data ?? []).map((row) => String((row as Record<string, unknown>)[t.key])));
}
