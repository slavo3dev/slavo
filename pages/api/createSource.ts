/* eslint-disable @typescript-eslint/no-explicit-any */
// Next.js API route support: https://nextjs.org/docs/api-routes/introduction
import type { NextApiRequest, NextApiResponse } from "next";
import supabase from "../../lib/supabase";
import { requireUser } from "lib/auth/server";
import { cleanHttpUrl, cleanText } from "lib/porch/public";


interface Source {
  id: number;
  text: string;
  source: string;
  category: string;
  email: string | null;
  created_at: string;
  exelent: number;
  false: number;
  like: number;
}


interface Data {
  ticket?: string;
  data?: Source | any;
  error?: string;
}

export default async function handler(
	req: NextApiRequest,
	res: NextApiResponse<Data | { message: string }>
)
{
	if (req.method !== "POST") {
		res.setHeader("Allow", "POST");
		return res.status(405).json({ message: "Method not allowed." });
	}

	// The submitter is the verified session's email, never one from the body.
	const user = await requireUser(req, res);
	if (!user) return;

	const text = cleanText(req.body?.text, 200);
	const source = cleanHttpUrl(req.body?.source);
	const category = cleanText(req.body?.category, 80);
	if (!text || !source || !category) {
		return res.status(422).json({ message: "Text (up to 200 characters), a valid link and a category are required." });
	}

	const { data: insertedData, error } = await supabase
		.from("sources")
		.insert([{ text, source, category, email: user.email }])
		.select("id, text, source, category, created_at");

	if (error || !insertedData?.[0]) {
		console.error("Failed to create source:", error?.message);
		return res.status(500).json({ message: "Oops, the source was not created. Please try again." });
	}

	res.status(200).json({ ticket: "Great New Source is Added", data: { ...insertedData[0], likesCount: 0, likedByMe: false } });
}
