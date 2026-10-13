import type { NextApiRequest, NextApiResponse } from "next";
import supabase from "lib/supabase";
import { requireUser } from "lib/auth/server";
import { likeList } from "lib/porch/public";
import { sameEmail } from "lib/auth/email";

const MAX_IDS = 500;

/** Which of the given Free Resources entries the signed-in user liked. Nothing about other people is returned. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const ids: number[] = Array.isArray(req.body?.ids)
    ? req.body.ids.filter((id: unknown): id is number => typeof id === "number" && Number.isInteger(id) && id > 0).slice(0, MAX_IDS)
    : [];
  if (!ids.length) return res.status(200).json({ items: {} });

  const { data, error } = await supabase.from("sources").select("id, likes").in("id", ids);
  if (error) {
    console.error("Failed to load resource viewer state:", error.message);
    return res.status(500).json({ message: "Failed to load your likes." });
  }

  const items: Record<string, { likedByMe: boolean }> = {};
  for (const row of (data ?? []) as { id: number; likes?: unknown }[]) {
    items[String(row.id)] = { likedByMe: likeList(row.likes).some((email) => sameEmail(email, user.email)) };
  }
  return res.status(200).json({ items });
}
