import type { NextApiRequest, NextApiResponse } from "next";
import supabase from "lib/supabase";
import { PORCH_SERVER_COLUMNS, toPublicPorch } from "lib/porch/public";

const MAX_LIMIT = 100;

function intParam(value: string | string[] | undefined, fallback: number, max: number) {
  const parsed = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(parsed) && parsed >= 0 ? Math.min(parsed, max) : fallback;
}

/** Public Porch feed: display fields and like counts only, never emails. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const offset = intParam(req.query.offset, 0, 100_000);
  const limit = intParam(req.query.limit, MAX_LIMIT, MAX_LIMIT) || MAX_LIMIT;

  const { data, error } = await supabase
    .from("porch")
    .select(PORCH_SERVER_COLUMNS)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error("Failed to load Porch feed:", error.message);
    return res.status(500).json({ message: "Failed to load updates." });
  }

  return res.status(200).json((data ?? []).map((row) => toPublicPorch(row)));
}
