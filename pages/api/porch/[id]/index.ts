import type { NextApiRequest, NextApiResponse } from "next";
import supabase from "lib/supabase";
import { requireUser } from "lib/auth/server";
import { sameEmail } from "lib/auth/email";
import { cleanText, PORCH_SERVER_COLUMNS, PORCH_TEXT_MAX, toPublicPorch } from "lib/porch/public";

/** Edits the text of a Porch update. Only its author may edit it. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "PATCH") {
    res.setHeader("Allow", "PATCH");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const id = typeof req.query.id === "string" ? req.query.id : "";
  const text = cleanText(req.body?.text, PORCH_TEXT_MAX);
  if (!id || !text) {
    return res.status(422).json({ message: `Write an update of up to ${PORCH_TEXT_MAX} characters.` });
  }

  const { data: existing, error: readError } = await supabase.from("porch").select("email").eq("new_id", id).maybeSingle();
  if (readError) {
    console.error("Failed to read Porch update:", readError.message);
    return res.status(500).json({ message: "Failed to update." });
  }
  if (!existing) return res.status(404).json({ message: "Update not found." });
  if (!sameEmail(existing.email, user.email)) return res.status(403).json({ message: "You can only edit your own updates." });

  const { data, error } = await supabase
    .from("porch")
    .update({ text })
    .eq("new_id", id)
    .eq("email", existing.email)
    .select(PORCH_SERVER_COLUMNS);

  if (error || !data?.[0]) {
    console.error("Failed to update Porch update:", error?.message);
    return res.status(500).json({ message: "Failed to update." });
  }

  return res.status(200).json(toPublicPorch(data[0], user.email));
}
