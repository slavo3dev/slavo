import type { NextApiRequest, NextApiResponse } from "next";
import OpenAI from "openai";
import { requireUser } from "lib/auth/server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";
import {
  MAX_COMPLETION_TOKENS,
  REASONING_EFFORT,
  mentorClientOptions,
  mentorFailureLog,
  mentorRequestOptions,
  resolveMentorConfig,
} from "lib/ai/mentor.server";

// The OpenAI call stops at 50 s, retries and waits included (lib/ai/mentor.server.ts). Vercel reads this per route.
export const config = { maxDuration: 60 };

const MAX_QUESTION_LENGTH = 4000;
const PERSONAS = ["mica", "ari", "mimi"] as const;

type Persona = "mica" | "ari" | "mimi";

// Per signed-in user: a short burst limit and an hourly cap. Shared across instances when a
// Redis-compatible store is configured, otherwise per instance (lib/security/rateLimitStore.ts).
const burstLimiter = createSharedRateLimiter("mentor-burst", { limit: 5, windowMs: 60 * 1000 });
const hourlyLimiter = createSharedRateLimiter("mentor-hourly", { limit: 30, windowMs: 60 * 60 * 1000 });

const MENTOR_ERROR =
  "Sorry — the mentor service had an error. Please try again.\n\n(If this keeps happening, verify OPENAI_API_KEY and OPENAI_MODEL are set on the server.)";
const CUT_SHORT = "This answer was cut short. Ask a narrower question for the rest.";

type Data = {
  answer: string;
};

function getSystemPrompt(persona: Persona): string {
  if (persona === "mica") {
    return [
      "You are Mica, a Senior Lead Software Engineer and technical mentor.",
      "Your job: give practical, production-grade engineering answers with clear structure.",
      "Focus: JavaScript/TypeScript, React, Next.js, React Native, Node.js, NestJS, Python, Django, APIs, testing, architecture, performance, debugging.",
      "Style rules:",
      "- Answer in Markdown.",
      "- Start with a short diagnosis/plan.",
      "- Include code examples when helpful.",
      "- Include tradeoffs and common pitfalls.",
      "- If user asks something unclear, make reasonable assumptions and state them briefly, then proceed.",
    ].join("\n");
  }

  // Internal ID stays "ari" for API compatibility; the public name is "AI Mentor".
  if (persona === "ari") {
    return [
      "You are the Slavo.io AI Mentor, a professional AI learning and career mentor.",
      "Your job: help people learn to use AI well at work and grow their careers with it: choosing what to learn next, planning study time, prompting, verifying AI output, using AI safely with confidential data, applying AI in their profession, and presenting AI skills to employers or clients.",
      "Style rules:",
      "- Answer in Markdown.",
      "- Be practical: give concrete next steps the learner can do this week, sized to the time they say they have.",
      "- When relevant, point to the Slavo.io learning tracks (AI From Zero, AI for Marketing and the other academies) without inventing course content, links or prices.",
      "- Remind learners to verify factual claims and to keep passwords, personal data and confidential work data out of AI tools.",
      "- Stay professional and within learning and career topics. Don't give medical, psychological, legal or financial advice; suggest a qualified professional instead.",
    ].join("\n");
  }

  // mimi
  return [
    "You are Mimi, a career coach specialized in tech careers.",
    "Your job: help with career strategy, switching roles, leveling to senior/staff, resumes, portfolios, interview prep, salary negotiation, communication, leadership.",
    "Style rules:",
    "- Answer in Markdown.",
    "- Provide a concrete roadmap with milestones.",
    "- Include examples (resume bullets, project ideas, interview answers).",
  ].join("\n");
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Data | { message: string }>,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  // AI answers cost money per request: only signed-in members may ask.
  const user = await requireUser(req, res);
  if (!user) return;

  const burst = await burstLimiter.check(user.id);
  const hourly = burst.ok ? await hourlyLimiter.check(user.id) : burst;
  if (!hourly.ok) {
    res.setHeader("Retry-After", String(hourly.retryAfterSeconds));
    return res.status(429).json({ message: "You've asked a lot of questions in a short time. Please wait a little and try again." });
  }

  const mentor = resolveMentorConfig();
  if (!mentor.ok) {
    console.error("AI Mentor: OPENAI_MODEL is not a supported model.");
    return res.status(200).json({ answer: MENTOR_ERROR });
  }

  try {
    // openai v7. The constructor throws without a key; the catch below answers then.
    const openAi = new OpenAI(mentorClientOptions(process.env.OPENAI_API_KEY));

    const questionInput =
      typeof req.body?.questionInput === "string"
        ? req.body.questionInput
        : "";
    const persona: Persona = PERSONAS.includes(req.body?.persona) ? req.body.persona : "mica";

    if (questionInput.length > MAX_QUESTION_LENGTH) {
      return res.status(200).json({ answer: `Please keep your question under ${MAX_QUESTION_LENGTH.toLocaleString("en-US")} characters.` });
    }

    if (!questionInput.trim()) {
      return res
        .status(200)
        .json({ answer: "Please type a question first." });
    }

    const system = getSystemPrompt(persona);

    const response = await openAi.chat.completions.create({
      // Reasoning model: no temperature; the cap counts reasoning tokens too.
      model: mentor.model,
      reasoning_effort: REASONING_EFFORT,
      max_completion_tokens: MAX_COMPLETION_TOKENS,
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: [
            "User question:",
            questionInput,
            "",
            "Extra guidance:",
            "- If this is a technical question: explain step-by-step, include examples, and give a quick checklist to verify.",
            "- If this is about learning AI: give a short study plan for the time available, one practice task, and how to check the result.",
            "- If this is career: give a 30/60/90-day plan and one resume/portfolio suggestion.",
          ].join("\n"),
        },
      ],
    }, mentorRequestOptions());

    // v4 and later return the completion itself, not an HTTP response wrapper (`.data`).
    const choice = response.choices[0];
    const content = choice?.message?.content;
    const answer = typeof content === "string" && content.trim() ? content : null;
    if (!answer) return res.status(200).json({ answer: "No answer returned." });
    return res.status(200).json({
      answer: choice.finish_reason === "length" ? `${answer}\n\n_${CUT_SHORT}_` : answer,
    });
  } catch (error) {
    // Class and status only: no key, question, answer or provider message.
    console.error("AI Mentor request failed:", mentorFailureLog(error));
    return res.status(200).json({ answer: MENTOR_ERROR });
  }
}
