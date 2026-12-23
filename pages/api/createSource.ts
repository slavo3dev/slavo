import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";
import { cleanHttpUrl, cleanText } from "lib/porch/public";

/**
 * Adds a Free Resources entry as the signed-in learner. The database stamps the submitter
 * from the verified token; the body can't choose it.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const text = cleanText(req.body?.text, 200);
  const source = cleanHttpUrl(req.body?.source);
  const category = cleanText(req.body?.category, 80);
  if (!text || !source || !category) {
    return res.status(422).json({ message: "Text (up to 200 characters), a valid link and a category are required." });
  }

  const { data, error } = await learner.db.from("sources").insert([{ text, source, category }]).select("id, text, source, category, created_at");
  if (error || !data?.[0]) {
    console.error("Failed to create source:", error?.code);
    return res.status(500).json({ message: "Oops, the source was not created. Please try again." });
  }

  return res.status(200).json({ ticket: "Great New Source is Added", data: { ...data[0], likesCount: 0, likedByMe: false } });
}
