import type { NextApiRequest, NextApiResponse } from "next";
import supabase from "lib/supabase";
import { getVerifiedUser, requireUser } from "lib/auth/server";
import { sameEmail } from "lib/auth/email";
import { cleanText, COMMENT_MAX, COMMENT_SERVER_COLUMNS, type CommentRow, toPublicComment } from "lib/porch/public";

/**
 * Shared comment API logic for Porch updates (`porch-comments`) and Free
 * Resources (`comments`). Reads are public but never return the author's
 * email; writes need a verified session; edits and deletes need ownership.
 */

type Table = "porch-comments" | "comments";

interface Options {
  table: Table;
  /** `comments.sourceId` is numeric; `porch-comments.sourceId` is a Porch `new_id`. */
  parseSourceId: (value: string) => string | number | null;
  onCreated?: (args: { sourceId: string | number; actorEmail: string }) => Promise<void>;
  /** Columns to read. `comments` has no documented `created_at`. */
  columns?: string;
  orderBy?: string;
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export function createGetHandler({ table, parseSourceId, columns = COMMENT_SERVER_COLUMNS, orderBy = "created_at" }: Options) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return res.status(405).json({ error: "Method not allowed" });
    }
    const sourceId = parseSourceId(one(req.query.sourceId));
    if (sourceId === null) return res.status(400).json({ error: "sourceId is required" });

    const [viewer, result] = await Promise.all([
      getVerifiedUser(req),
      supabase.from(table).select(columns).eq("sourceId", sourceId).order(orderBy, { ascending: true }),
    ]);

    if (result.error) {
      console.error(`Failed to fetch ${table}:`, result.error.message);
      return res.status(500).json({ error: "Failed to fetch comments" });
    }
    return res.status(200).json(((result.data ?? []) as unknown as CommentRow[]).map((row) => toPublicComment(row, viewer?.email)));
  };
}

export function createWriteHandler({ table, parseSourceId, onCreated, columns = COMMENT_SERVER_COLUMNS }: Options) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (!["POST", "PUT", "DELETE"].includes(req.method ?? "")) {
      res.setHeader("Allow", "POST, PUT, DELETE");
      return res.status(405).json({ message: "Method not allowed." });
    }

    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === "POST") {
      const message = cleanText(req.body?.message, COMMENT_MAX);
      const sourceId = parseSourceId(String(req.body?.sourceId ?? ""));
      if (!message || sourceId === null) {
        return res.status(422).json({ message: "A comment and a source id are required." });
      }
      const { data, error } = await supabase
        .from(table)
        .insert([{ message, userInfo: user.email, sourceId }])
        .select(columns);
      if (error || !data?.[0]) {
        console.error(`Failed to insert into ${table}:`, error?.message);
        return res.status(500).json({ message: "Failed to store the comment." });
      }
      if (onCreated) {
        try {
          await onCreated({ sourceId, actorEmail: user.email });
        } catch (notifyError) {
          console.error("Comment saved, notification failed:", notifyError);
        }
      }
      return res.status(202).json({ message: "Success! Comment stored.", payload: toPublicComment(data[0] as unknown as CommentRow, user.email) });
    }

    const id = one(req.query.id);
    if (!id) return res.status(422).json({ message: "Comment id is required." });

    const { data: existing, error: readError } = await supabase.from(table).select("id, userInfo").eq("id", id).maybeSingle();
    if (readError) {
      console.error(`Failed to read ${table}:`, readError.message);
      return res.status(500).json({ message: "Failed to change the comment." });
    }
    if (!existing) return res.status(404).json({ message: "Comment not found." });
    if (!sameEmail(existing.userInfo, user.email)) {
      return res.status(403).json({ message: "You can only change your own comments." });
    }

    if (req.method === "PUT") {
      const message = cleanText(req.body?.message, COMMENT_MAX);
      if (!message) return res.status(422).json({ message: "Message is required." });
      const { data, error } = await supabase
        .from(table)
        .update({ message })
        .eq("id", id)
        .eq("userInfo", existing.userInfo)
        .select(columns);
      if (error || !data?.[0]) {
        console.error(`Failed to update ${table}:`, error?.message);
        return res.status(500).json({ message: "Failed to update the comment." });
      }
      return res.status(200).json({ message: "Success! Comment updated.", payload: toPublicComment(data[0] as unknown as CommentRow, user.email) });
    }

    const { error } = await supabase.from(table).delete().eq("id", id).eq("userInfo", existing.userInfo);
    if (error) {
      console.error(`Failed to delete from ${table}:`, error.message);
      return res.status(500).json({ message: "Failed to delete the comment." });
    }
    return res.status(200).json({ message: "Success! Comment deleted." });
  };
}

export const parsePorchSourceId = (value: string) => (value && value.length <= 64 ? value : null);
export const parseResourceSourceId = (value: string) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

/** `comments` (Free Resources) columns as documented in docs/FEATURES.md §20. */
export const RESOURCE_COMMENT_COLUMNS = "id, message, sourceId, userInfo";
