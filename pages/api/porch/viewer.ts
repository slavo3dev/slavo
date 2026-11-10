import type { NextApiRequest, NextApiResponse } from "next";
import supabase from "lib/supabase";
import { requireUser } from "lib/auth/server";
import { likeList } from "lib/porch/public";
import { sameEmail } from "lib/auth/email";

const MAX_IDS = 500;

/**
 * Viewer-specific Porch state for the signed-in user: which of the given
 * updates are theirs, which they liked, and their learning-day count.
 * Nothing about other people is returned.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const ids: string[] = Array.isArray(req.body?.ids)
    ? req.body.ids.filter((id: unknown): id is string => typeof id === "string" && id.length > 0 && id.length <= 64).slice(0, MAX_IDS)
    : [];

  const [{ count, error: countError }, rows] = await Promise.all([
    supabase.from("porch").select("new_id", { count: "exact", head: true }).eq("email", user.email),
    ids.length ? supabase.from("porch").select("new_id, email, likes").in("new_id", ids) : Promise.resolve({ data: [], error: null }),
  ]);

  if (countError || rows.error) {
    console.error("Failed to load Porch viewer state:", countError?.message ?? rows.error?.message);
    return res.status(500).json({ message: "Failed to load your Porch state." });
  }

  const items: Record<string, { isMine: boolean; likedByMe: boolean }> = {};
  for (const row of (rows.data ?? []) as { new_id: string | number; email?: string | null; likes?: unknown }[]) {
    items[String(row.new_id)] = {
      isMine: sameEmail(row.email, user.email),
      likedByMe: likeList(row.likes).some((email) => sameEmail(email, user.email)),
    };
  }

  return res.status(200).json({ learningDays: count ?? 0, items });
}
