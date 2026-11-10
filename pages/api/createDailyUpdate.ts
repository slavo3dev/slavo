import type { NextApiRequest, NextApiResponse } from "next";
import supabase from "lib/supabase";
import { requireUser } from "lib/auth/server";
import { cleanHttpUrl, cleanText, PORCH_SERVER_COLUMNS, PORCH_TEXT_MAX, toPublicPorch } from "lib/porch/public";

/**
 * Creates a Porch update for the signed-in user.
 * The author is the verified session's email; any email in the body is ignored.
 * The old unauthenticated PATCH "excellent" vote was unused and is removed.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const text = cleanText(req.body?.text, PORCH_TEXT_MAX);
  const source = cleanHttpUrl(req.body?.source);
  if (!text || !source) {
    return res.status(422).json({ message: `Write an update (up to ${PORCH_TEXT_MAX} characters) and add a valid http(s) link.` });
  }

  const { data, error } = await supabase
    .from("porch")
    .insert([{ text, source, email: user.email }])
    .select(PORCH_SERVER_COLUMNS);

  if (error || !data?.[0]) {
    console.error("Failed to create Porch update:", error?.message);
    return res.status(500).json({ message: "Your update was not saved. Please try again." });
  }

  return res.status(201).json({
    ticket: "Well done! Your daily update is added.",
    newUpdate: [toPublicPorch(data[0], user.email)],
  });
}
