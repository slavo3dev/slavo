import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";
import { cleanHttpUrl, cleanText, PORCH_PUBLIC_COLUMNS, PORCH_PUBLIC_VIEW, PORCH_TEXT_MAX, PORCH_WRITE_COLUMNS, toPublicPorch } from "lib/porch/public";

/**
 * Creates a Porch update as the signed-in learner. The database stamps the author from the
 * verified token; nothing in the body can choose it.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const text = cleanText(req.body?.text, PORCH_TEXT_MAX);
  const source = cleanHttpUrl(req.body?.source);
  if (!text || !source) {
    return res.status(422).json({ message: `Write an update (up to ${PORCH_TEXT_MAX} characters) and add a valid http(s) link.` });
  }

  const inserted = await learner.db.from("porch").insert([{ text, source }]).select(PORCH_WRITE_COLUMNS);
  const newId = (inserted.data?.[0] as { new_id?: string } | undefined)?.new_id;
  if (inserted.error || !newId) {
    console.error("Failed to create Porch update:", inserted.error?.code);
    return res.status(500).json({ message: "Your update was not saved. Please try again." });
  }
  // Read it back through the public view, so it carries the author's display name.
  const { data, error } = await learner.db.from(PORCH_PUBLIC_VIEW).select(PORCH_PUBLIC_COLUMNS).eq("new_id", newId);
  if (error || !data?.[0]) {
    console.error("Failed to read the new Porch update:", error?.code);
    return res.status(500).json({ message: "Your update was saved; refresh to see it." });
  }

  return res.status(201).json({
    ticket: "Well done! Your daily update is added.",
    newUpdate: [toPublicPorch(data[0], { mine: true })],
  });
}
