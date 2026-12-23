import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";
import { emailName, parseUsername, USERNAME_HINT, type PublicIdentity } from "lib/profile/publicIdentity";

/**
 * The signed-in learner's public identity: their username and whether their email is shown
 * on their posts and comments. Reads and writes run as the learner, so RLS limits them to
 * their own profile and the grants to these two fields (migration 0500).
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "PATCH") {
    res.setHeader("Allow", "GET, PATCH");
    return res.status(405).json({ message: "Method not allowed." });
  }
  res.setHeader("Cache-Control", "no-store");

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const reply = (row: { username: string | null; share_email: boolean } | null) => {
    const username = row?.username ?? null;
    const identity: PublicIdentity = { username, shareEmail: Boolean(row?.share_email), displayName: username ?? emailName(learner.user.email) };
    return res.status(200).json(identity);
  };

  if (req.method === "GET") {
    const { data, error } = await learner.db.from("profile").select("username, share_email").eq("id", learner.user.id).maybeSingle();
    if (error) {
      console.error("Failed to read public identity:", error.code);
      return res.status(500).json({ message: "Failed to load your profile." });
    }
    return reply(data);
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const keys = Object.keys(body);
  if (!keys.length || keys.some((key) => key !== "username" && key !== "shareEmail")) {
    return res.status(422).json({ message: "Send username and/or shareEmail." });
  }
  const changes: { username?: string | null; share_email?: boolean } = {};
  if ("username" in body) {
    const username = parseUsername(body.username);
    if (username === undefined) return res.status(422).json({ message: `Choose a username of ${USERNAME_HINT}`, code: "INVALID_USERNAME" });
    changes.username = username;
  }
  if ("shareEmail" in body) {
    if (typeof body.shareEmail !== "boolean") return res.status(422).json({ message: "shareEmail must be true or false." });
    changes.share_email = body.shareEmail;
  }

  const { data, error } = await learner.db.from("profile").update(changes).eq("id", learner.user.id).select("username, share_email");
  if (error) {
    if (error.code === "23505") return res.status(409).json({ message: "That username is taken. Try another.", code: "USERNAME_TAKEN" });
    console.error("Failed to save public identity:", error.code);
    return res.status(500).json({ message: "Failed to save your profile." });
  }
  if (!data?.length) return res.status(404).json({ message: "Your profile was not found." });
  return reply(data[0]);
}
