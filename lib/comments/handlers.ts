import type { NextApiRequest, NextApiResponse } from "next";
import { supabasePublic } from "lib/supabase/public";
import { getRequestIdentity, requireLearner } from "lib/auth/server";
import { supabaseAsLearner } from "lib/auth/requestIdentity.server";
import { cleanIds, cleanText, cleanUuids, COMMENT_MAX, COMMENT_PUBLIC_VIEWS, PORCH_COMMENT_COLUMNS, type CommentRow, toPublicComment } from "lib/porch/public";

/**
 * Shared comment API logic for Porch updates (`porch-comments`) and Free Resources
 * (`comments`), Phase 02B.1. Reads are public, through the views of migration 0500, and
 * carry only the author's display name (and email if they chose to share it); "is this mine" comes
 * from the viewer's own database client. Writes run as the learner, so the database stamps
 * the author and RLS allows edits and deletes only on their own comments (others: 404).
 * A comment on a Porch update notifies its author through a database trigger.
 */

type Table = "porch-comments" | "comments";

interface Options {
  table: Table;
  /** `comments.sourceId` is numeric; `porch-comments.sourceId` is a Porch `new_id`. */
  parseSourceId: (value: string) => string | number | null;
  /** Columns to read. `comments` has no documented `created_at`. */
  columns?: string;
  orderBy?: string;
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export function createGetHandler({ table, parseSourceId, columns = PORCH_COMMENT_COLUMNS, orderBy = "created_at" }: Options) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return res.status(405).json({ error: "Method not allowed" });
    }
    const sourceId = parseSourceId(one(req.query.sourceId));
    if (sourceId === null) return res.status(400).json({ error: "sourceId is required" });

    const [identity, result] = await Promise.all([
      getRequestIdentity(req),
      supabasePublic.from(COMMENT_PUBLIC_VIEWS[table]).select(columns).eq("sourceId", sourceId).order(orderBy, { ascending: true }),
    ]);
    if (result.error) {
      console.error(`Failed to fetch ${table}:`, result.error.code);
      return res.status(500).json({ error: "Failed to fetch comments" });
    }

    // A rejected credential reads as a guest: the comments are public either way.
    let mine = new Set<string>();
    if (identity.status === "verified") {
      const own = await supabaseAsLearner(identity.accessToken).rpc("my_comment_ids", { p_table: table, p_source_id: String(sourceId) });
      if (!own.error) mine = new Set(((own.data ?? []) as (number | string)[]).map(String));
    }
    return res.status(200).json(((result.data ?? []) as unknown as CommentRow[]).map((row) => toPublicComment(row, mine.has(String(row.id)))));
  };
}

export function createWriteHandler({ table, parseSourceId, columns = PORCH_COMMENT_COLUMNS }: Options) {
  // Writes go to the table; the result is read back through the public view for the author's name.
  const readBack = async (db: { from: (name: string) => any }, id: string) => {
    const { data, error } = await db.from(COMMENT_PUBLIC_VIEWS[table]).select(columns).eq("id", id);
    return error || !data?.[0] ? null : (data[0] as CommentRow);
  };
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (!["POST", "PUT", "DELETE"].includes(req.method ?? "")) {
      res.setHeader("Allow", "POST, PUT, DELETE");
      return res.status(405).json({ message: "Method not allowed." });
    }

    const learner = await requireLearner(req, res);
    if (!learner) return;

    if (req.method === "POST") {
      const message = cleanText(req.body?.message, COMMENT_MAX);
      const sourceId = parseSourceId(String(req.body?.sourceId ?? ""));
      if (!message || sourceId === null) {
        return res.status(422).json({ message: "A comment and a source id are required." });
      }
      const { data, error } = await learner.db.from(table).insert([{ message, sourceId }]).select("id");
      const newId = (data?.[0] as { id?: string } | undefined)?.id;
      if (error || !newId) {
        console.error(`Failed to insert into ${table}:`, error?.code);
        return res.status(500).json({ message: "Failed to store the comment." });
      }
      const row = await readBack(learner.db, String(newId));
      if (!row) return res.status(500).json({ message: "Comment stored; refresh to see it." });
      return res.status(202).json({ message: "Success! Comment stored.", payload: toPublicComment(row, true) });
    }

    // Comment ids are uuids in both comment tables (production inventory A3).
    const [id] = cleanUuids([one(req.query.id)], 1);
    if (!id) return res.status(422).json({ message: "Comment id is required." });

    if (req.method === "PUT") {
      const message = cleanText(req.body?.message, COMMENT_MAX);
      if (!message) return res.status(422).json({ message: "Message is required." });
      const { data, error } = await learner.db.from(table).update({ message }).eq("id", id).select("id");
      if (error) {
        console.error(`Failed to update ${table}:`, error.code);
        return res.status(500).json({ message: "Failed to update the comment." });
      }
      if (!data?.length) return res.status(404).json({ message: "Comment not found." });
      const row = await readBack(learner.db, id);
      if (!row) return res.status(500).json({ message: "Comment updated; refresh to see it." });
      return res.status(200).json({ message: "Success! Comment updated.", payload: toPublicComment(row, true) });
    }

    const { data, error } = await learner.db.from(table).delete().eq("id", id).select("id");
    if (error) {
      console.error(`Failed to delete from ${table}:`, error.code);
      return res.status(500).json({ message: "Failed to delete the comment." });
    }
    if (!data?.length) return res.status(404).json({ message: "Comment not found." });
    return res.status(200).json({ message: "Success! Comment deleted." });
  };
}

/** Porch comments point at a Porch post (uuid); resource comments at a resource (bigint). */
export const parsePorchSourceId = (value: string) => {
  const [id] = cleanUuids([value], 1);
  return id ?? null;
};
export const parseResourceSourceId = (value: string) => {
  const [id] = cleanIds([value], 1);
  return id ?? null;
};

export { RESOURCE_COMMENT_COLUMNS } from "lib/porch/public";
