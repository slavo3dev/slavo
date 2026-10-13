import type { NextApiRequest, NextApiResponse } from "next";
import supabase from "lib/supabase";
import { requireUser } from "lib/auth/server";
import { toggleLike } from "lib/porch/public";
import { parseResourceSourceId } from "lib/comments/handlers";
import { toPublicSource } from "lib/sources/public";

/**
 * Toggles the signed-in user's like on a Free Resources entry. Likes are
 * still stored as an email array (schema change pending, see the Phase 01A
 * report §6.2); the server changes only the caller's own entry and returns a
 * count, never the list.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const id = parseResourceSourceId(typeof req.query.id === "string" ? req.query.id : "");
  if (!id) return res.status(422).json({ message: "Resource id is required." });

  const { data: existing, error: readError } = await supabase.from("sources").select("id, likes").eq("id", id).maybeSingle();
  if (readError) {
    console.error("Failed to read resource likes:", readError.message);
    return res.status(500).json({ message: "Failed to update likes." });
  }
  if (!existing) return res.status(404).json({ message: "Resource not found." });

  const likes = toggleLike(existing.likes, user.email);
  const { error } = await supabase.from("sources").update({ likes }).eq("id", id);
  if (error) {
    console.error("Failed to update resource likes:", error.message);
    return res.status(500).json({ message: "Failed to update likes." });
  }

  const updated = toPublicSource({ ...existing, likes }, user.email);
  return res.status(200).json({ likesCount: updated.likesCount, likedByMe: updated.likedByMe });
}
