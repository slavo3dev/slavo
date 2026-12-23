import type { NextApiRequest, NextApiResponse } from "next";
import { supabasePublic } from "lib/supabase/public";
import { publicReadFailure, schemaNotReady } from "lib/supabase/publicRead";
import { PORCH_PUBLIC_COLUMNS, PORCH_PUBLIC_VIEW, toPublicPorch } from "lib/porch/public";

const MAX_LIMIT = 100;

function intParam(value: string | string[] | undefined, fallback: number, max: number) {
  const parsed = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(parsed) && parsed >= 0 ? Math.min(parsed, max) : fallback;
}

/** Public Porch feed: display fields, author names and like counts only (the database grants nothing else). */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const offset = intParam(req.query.offset, 0, 100_000);
  const limit = intParam(req.query.limit, MAX_LIMIT, MAX_LIMIT) || MAX_LIMIT;

  const { data, error } = await supabasePublic
    .from(PORCH_PUBLIC_VIEW)
    .select(PORCH_PUBLIC_COLUMNS)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  res.setHeader("Cache-Control", "no-store");
  if (error) {
    console.error(publicReadFailure("Porch feed API", error));
    return schemaNotReady(error)
      ? res.status(503).json({ message: "Updates are unavailable right now.", code: "SCHEMA_NOT_READY" })
      : res.status(500).json({ message: "Failed to load updates." });
  }

  return res.status(200).json((data ?? []).map((row) => toPublicPorch(row)));
}
