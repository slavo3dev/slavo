import type { LessonContent } from "../model";

const MODULE = { id: "mkt-module-1", title: "AI for Marketing, module 1: Safe foundations for marketers", trackIds: ["ai-for-marketing"] };

const SHARED = {
  version: "2026-12-21.1",
  status: "preview" as const,
  module: MODULE,
  technical: false,
  review: { offsetsDays: [2, 7, 21, 60] },
};

export const mktModule1: LessonContent[] = [
  // ── 1. Marketing fundamentals for working with AI ──────────────────────
  {
    ...SHARED,
    id: "mkt-marketing-fundamentals-for-ai",
    title: "Marketing fundamentals for working with AI",
    description: "Audience, positioning, funnel stage and a measurable goal: the context every marketing prompt needs.",
    skillId: "mkt.marketing-fundamentals",
    order: 1,
    objectives: ["Describe an audience, a positioning statement and a funnel stage for one product, and connect a marketing goal to a measurable result."],
    sections: [
      {
        id: "fundamentals-first",
        stage: "learn",
        title: "Why fundamentals come first",
        minutes: 3,
        blocks: [
          {
            type: "text",
            id: "fundamentals-first-text",
            heading: "Why fundamentals come first",
            paragraphs: [
              "AI can produce marketing copy in seconds, but it can't know who your customer is, what makes your product different, or what result you need. Without those, you get generic text that sounds like everyone else's. These fundamentals are the context your prompts will carry.",
            ],
          },
        ],
      },
      {
        id: "audience-and-positioning",
        stage: "learn",
        title: "Audience and positioning",
        minutes: 4,
        blocks: [
          {
            type: "text",
            id: "audience-and-positioning-text",
            heading: "Audience and positioning",
            paragraphs: [
              "Audience: a specific group with a shared problem. \"Freelance designers who invoice late because they hate admin\" is an audience; \"small businesses\" isn't.",
              "Positioning: one sentence on who it's for, what it does, and why it's different from the alternatives the audience already uses.",
            ],
          },
        ],
      },
      {
        id: "funnel-and-goal",
        stage: "learn",
        title: "Funnel stage and goal",
        minutes: 4,
        blocks: [
          {
            type: "text",
            id: "funnel-and-goal-text",
            heading: "Funnel stage and goal",
            paragraphs: [
              "Funnel stage: where the audience is. Unaware of the problem, comparing options, ready to buy, or already a customer. Each stage needs a different message.",
              "Goal and metric: what should change, and how you'll measure it. Sign-ups, replies, repeat purchases. Choose one you can actually see in your data.",
            ],
          },
        ],
      },
      {
        id: "snapshot-example",
        stage: "learn",
        title: "A worked snapshot",
        minutes: 4,
        blocks: [
          {
            type: "worked_example",
            id: "invoicing-app-example",
            title: "A snapshot for an invoicing app",
            scenario: "An invented invoicing app wants AI help with its marketing, so the team first writes down the four fundamentals. The app and its claims are made up for this example.",
            steps: [
              "Audience: freelance designers in their first three years who invoice late.",
              "Positioning: for freelance designers who put off admin, our app turns a finished project into a sent invoice in two minutes, unlike spreadsheets that need setting up every time.",
              "Funnel stage: comparing options (they know late invoicing costs them money).",
              "Goal and metric: more trial sign-ups from design communities, measured as weekly trials from those referral sources.",
            ],
            takeaway: "Four short lines give every later prompt the context it needs to avoid generic copy.",
            illustration: "fictional",
          },
          {
            type: "callout",
            id: "public-or-invented-tip",
            tone: "tip",
            text: "Use a public brand or an invented one for practice, and keep confidential plans and figures out of anything you paste into a prompt.",
          },
        ],
      },
      {
        id: "check-understanding",
        stage: "practice",
        title: "Check your understanding",
        minutes: 5,
        blocks: [
          {
            type: "knowledge_check",
            id: "awareness-goal-check",
            question: "Is \"increase brand awareness\" a good goal for your snapshot?",
            options: [
              { id: "a", text: "Yes, it's the most common marketing goal, so it works as written.", feedback: "Being common doesn't make it measurable. As written, you couldn't tell whether it had happened." },
              { id: "b", text: "Not yet: make it measurable, such as more branded searches or direct visits per week, with a source for the number.", feedback: "Right. A goal becomes useful once it names a number you can see and where you'll find it." },
              { id: "c", text: "No, awareness can never be part of a marketing goal.", feedback: "Awareness is a fine aim. It only needs a metric attached so you can tell whether it changed." },
            ],
            answer: "b",
            explanation: "A goal needs a metric you can actually see in your data. Attach a number and a source, and a vague aim becomes a usable goal.",
          },
          {
            type: "knowledge_check",
            id: "pick-the-audience-check",
            question: "Which of these is a usable audience description?",
            options: [
              { id: "a", text: "\"Small businesses\"", feedback: "Too broad: it names no shared problem, so the copy would have to speak to everyone." },
              { id: "b", text: "\"Everyone who might need an app\"", feedback: "This describes no group at all. AI would fill the gap with generic copy." },
              { id: "c", text: "\"People aged 25 to 45\"", feedback: "An age range alone says nothing about the problem they share or why they'd care." },
              { id: "d", text: "\"Café owners who lose regulars because they can't keep up with loyalty cards\"", feedback: "Right. It names a specific group and the problem they share, which is what a message can speak to." },
            ],
            answer: "d",
            explanation: "An audience is a specific group with a shared problem. Without the problem, there's nothing for your message to address.",
          },
          {
            type: "knowledge_check",
            id: "funnel-stage-check",
            question: "Your audience already knows late invoices cost them money and is looking at different tools. Which funnel stage are they in?",
            options: [
              { id: "a", text: "Comparing options", feedback: "Right. They know the problem and are weighing solutions, so your message should show why yours is different." },
              { id: "b", text: "Unaware of the problem", feedback: "They already know the problem exists, so they're past this stage." },
              { id: "c", text: "Already a customer", feedback: "They're still looking at tools, so they haven't chosen yours yet." },
            ],
            answer: "a",
            explanation: "Knowing the problem and looking at alternatives is the comparing stage. Each stage needs a different message, so naming it shapes the prompt.",
          },
        ],
      },
      {
        id: "snapshot-part-one",
        stage: "practice",
        title: "Write your snapshot, part 1",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "audience-and-positioning-exercise",
            title: "Write your marketing snapshot: audience and positioning",
            instructions: "Start a one-page snapshot for a product you work on, or a public brand you know well.",
            steps: [
              "Describe the audience in one sentence, including their problem.",
              "Write a positioning statement: who it's for, what it does, how it's different.",
            ],
            criteria: [
              "My audience is a specific group with a named problem.",
              "My positioning statement says who it's for, what it does and how it's different.",
            ],
          },
        ],
      },
      {
        id: "snapshot-part-two",
        stage: "practice",
        title: "Write your snapshot, part 2",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "funnel-and-metric-exercise",
            title: "Write your marketing snapshot: funnel stage and metric",
            instructions: "Finish the snapshot with the stage you'll focus on and how you'll measure success.",
            steps: [
              "Choose the funnel stage you'll focus on and say why.",
              "Pick one goal and the metric you'd use, and say where you'd find that number.",
            ],
            criteria: [
              "My snapshot covers audience, positioning, funnel stage and one metric.",
              "The metric is one I can actually measure, with a named source.",
              "I'd be comfortable pasting the snapshot into a prompt (no confidential data).",
            ],
          },
        ],
      },
    ],
    flashcards: [
      { id: "audience-card", prompt: "What makes a usable audience description?", answer: "A specific group with a shared problem, not a broad category." },
      { id: "positioning-card", prompt: "What does a positioning statement cover?", answer: "Who it's for, what it does, and why it's different from the alternatives the audience already uses." },
      { id: "funnel-card", prompt: "Name the four funnel stages used in this lesson.", answer: "Unaware of the problem, comparing options, ready to buy, already a customer." },
      { id: "goal-card", prompt: "What turns a marketing aim into a usable goal?", answer: "A metric you can actually see in your data, and a named source for the number." },
    ],
    reflection: { prompt: "Which of the four fundamentals was hardest to write for your product, and how would leaving it out change what AI writes for you?", minLength: 40 },
    summary: [
      "AI can't know your customer, your difference or your goal; the fundamentals are the context your prompts carry.",
      "Describe a specific audience with a shared problem, and a positioning that says how you differ.",
      "Name the funnel stage, and pick one goal with a metric you can actually measure.",
    ],
    completion: [
      "Your snapshot covers audience, positioning, funnel stage and one metric.",
      "The metric is one you can actually measure, with a named source.",
      "You'd be comfortable pasting the snapshot into a prompt (no confidential data).",
    ],
    safetyNote: "Use a public brand or an invented one for practice.",
  },

  // ── 2. Brand safety, claims and disclosure ─────────────────────────────
  {
    ...SHARED,
    id: "mkt-brand-safety",
    title: "Brand safety, claims and disclosure",
    description: "Review AI marketing copy for unsupported claims, rights issues, off-brand language and disclosure before anything is published.",
    skillId: "mkt.brand-safety",
    order: 2,
    objectives: ["Check AI marketing copy for unsupported claims, rights issues and off-brand language, using a review checklist before anything is published."],
    sections: [
      {
        id: "why-safety-check",
        stage: "learn",
        title: "Why AI copy needs a safety check",
        minutes: 3,
        blocks: [
          {
            type: "text",
            id: "why-safety-check-text",
            heading: "Why AI copy needs a safety check",
            paragraphs: [
              "AI drafts tend to exaggerate: \"the best\", \"guaranteed results\", \"clinically proven\". It can invent statistics and testimonials, echo a competitor's slogan, or slip into a tone your brand would never use. Advertising rules in most countries hold the brand responsible for every claim, regardless of who or what wrote it.",
            ],
          },
        ],
      },
      {
        id: "checklist-claims-rights",
        stage: "learn",
        title: "The checklist: claims, regulated topics, rights",
        minutes: 4,
        blocks: [
          {
            type: "text",
            id: "checklist-claims-rights-text",
            heading: "The five-point checklist, points 1 to 3",
            paragraphs: [
              "1. Claims: every factual or comparative claim has evidence you could show if asked. Invented examples of claims that need it: \"fastest\", \"30% cheaper\", \"loved by 10,000 customers\".",
              "2. Regulated topics: health, finance, legal, children and environmental claims go to a qualified reviewer before publishing.",
              "3. Rights: no competitor trademarks, real people, quotes or testimonials unless you have permission and they're real.",
            ],
            illustration: "hypothetical",
          },
        ],
      },
      {
        id: "checklist-voice-disclosure",
        stage: "learn",
        title: "The checklist: voice and disclosure",
        minutes: 3,
        blocks: [
          {
            type: "text",
            id: "checklist-voice-disclosure-text",
            heading: "The five-point checklist, points 4 and 5",
            paragraphs: [
              "4. Voice: the copy matches your brand's tone and avoids words your brand guide excludes.",
              "5. Disclosure: AI-generated images or synthetic people are disclosed where your platform or local rules require it, and sponsored content is labelled.",
            ],
          },
          {
            type: "callout",
            id: "local-rules-safety",
            tone: "safety",
            text: "This is a required safety topic for AI for Marketing. Local advertising rules apply and override this general checklist.",
          },
        ],
      },
      {
        id: "fix-soften-remove",
        stage: "learn",
        title: "Fix, soften or remove",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "fix-soften-remove-text",
            heading: "Fix, soften or remove",
            paragraphs: [
              "For each problem, either fix it (add evidence, rewrite in your voice), soften it (\"helps you invoice faster\" instead of \"the fastest invoicing app\"), or remove it. When in doubt, ask whoever approves marketing claims at your organization.",
            ],
          },
          {
            type: "worked_example",
            id: "one-ad-example",
            title: "One ad, three problems",
            scenario: "An invented AI draft for the fictional invoicing app: \"The #1 invoicing app trusted by 50,000 designers. Get paid twice as fast, guaranteed!\"",
            steps: [
              "Problems: \"#1\" and \"50,000\" need evidence; \"twice as fast, guaranteed\" is an unsupported promise.",
              "Reviewed: \"Send a professional invoice in two minutes, straight from your finished project. Try it free for 14 days.\"",
              "This assumes the two-minute figure and the trial are true, which you would confirm.",
            ],
            takeaway: "Remove what you can't prove, and keep the specific, true benefit.",
            illustration: "hypothetical",
          },
        ],
      },
      {
        id: "check-understanding-one",
        stage: "practice",
        title: "Check your understanding, part 1",
        minutes: 4,
        blocks: [
          {
            type: "knowledge_check",
            id: "testimonial-check",
            question: "An AI draft includes a glowing customer quote with a name. Can you publish it if it sounds realistic?",
            options: [
              { id: "a", text: "Yes, as long as the name is common enough not to point to a real person.", feedback: "A quote presented as a customer's words must come from a real customer. A plausible name makes it more misleading, not less." },
              { id: "b", text: "Yes, if you add a small note that the quote is illustrative.", feedback: "A testimonial implies a real customer's experience. Labelling an invented one doesn't make it a fair claim; use real ones instead." },
              { id: "c", text: "No: only publish real testimonials with the customer's permission.", feedback: "Right. An invented quote is a misleading claim, and real ones need the customer's permission." },
            ],
            answer: "c",
            explanation: "Testimonials are claims about real experiences. Only real quotes, used with permission, belong in published copy.",
          },
          {
            type: "knowledge_check",
            id: "regulated-topic-check",
            question: "An AI draft for a herbal tea says it \"supports a healthy immune system\". What should happen before publishing?",
            options: [
              { id: "a", text: "A qualified reviewer checks it, because it's a health claim.", feedback: "Right. Health is a regulated topic, so the claim goes to a qualified reviewer before anything is published." },
              { id: "b", text: "Soften it to \"may support\" and publish.", feedback: "Softening helps with exaggeration, but a health claim still needs a qualified reviewer; \"may\" doesn't take it out of the regulated category." },
              { id: "c", text: "Publish it, since it's a common phrase for teas.", feedback: "A phrase being common doesn't make it allowed. Health claims are regulated, and the brand is responsible for them." },
            ],
            answer: "a",
            explanation: "Health, finance, legal, children and environmental claims are regulated topics. They go to a qualified reviewer, whatever the wording.",
            illustration: "hypothetical",
          },
        ],
      },
      {
        id: "check-understanding-two",
        stage: "practice",
        title: "Check your understanding, part 2",
        minutes: 4,
        blocks: [
          {
            type: "knowledge_check",
            id: "unsupported-claim-check",
            question: "An AI draft says your app is \"the fastest invoicing app\". You have no data comparing it with other apps. What is the best fix?",
            options: [
              { id: "a", text: "Keep it; everyone in advertising says their product is the fastest.", feedback: "The brand is responsible for every claim it makes. A comparative claim without evidence is unsupported, however common." },
              { id: "b", text: "Soften it to a claim you can support, such as \"helps you invoice faster\".", feedback: "Right. Softening keeps the benefit while removing the comparison you can't prove." },
              { id: "c", text: "Change it to \"one of the fastest invoicing apps\".", feedback: "This is still a comparison with other apps, and you still have no data to back it." },
            ],
            answer: "b",
            explanation: "For each problem, fix it with evidence, soften it to what you can show, or remove it. Without comparison data, softening is the honest option.",
            illustration: "hypothetical",
          },
          {
            type: "knowledge_check",
            id: "disclosure-check",
            question: "Your ad uses an AI-generated image of a smiling \"customer\" who doesn't exist. Which checklist point applies most directly?",
            options: [
              { id: "a", text: "Voice", feedback: "Voice is about tone and wording. The issue here is that the person in the image isn't real." },
              { id: "b", text: "Claims", feedback: "The image may imply a claim, but the point written for synthetic people is a different one." },
              { id: "c", text: "Regulated topics", feedback: "Nothing here is a health, finance, legal, children's or environmental claim." },
              { id: "d", text: "Disclosure", feedback: "Right. Synthetic people are disclosed where your platform or local rules require it." },
            ],
            answer: "d",
            explanation: "The disclosure point covers AI-generated images and synthetic people, plus labelling sponsored content.",
          },
        ],
      },
      {
        id: "review-ads-one",
        stage: "practice",
        title: "Review three ads, part 1",
        minutes: 6,
        blocks: [
          {
            type: "exercise",
            id: "generate-and-review",
            title: "Review three ads: generate and check",
            instructions: "Ask an AI assistant for three short ads for a product you know. Review each with the five-point checklist.",
            steps: [
              "Generate three ads of up to 40 words each.",
              "Answer all five checklist points for each ad, writing down each problem.",
            ],
            criteria: [
              "All five checklist points are answered for all three ads.",
              "Every problem I found is written down.",
            ],
          },
        ],
      },
      {
        id: "review-ads-two",
        stage: "practice",
        title: "Review three ads, part 2",
        minutes: 6,
        blocks: [
          {
            type: "exercise",
            id: "fix-and-learn",
            title: "Review three ads: fix every issue",
            instructions: "Work through the problems you wrote down and fix every issue.",
            steps: [
              "Fix, soften or remove each problem.",
              "Note which problem appeared most often; that's where your future reviews should look first.",
            ],
            criteria: [
              "Every unsupported claim is removed, softened or backed by evidence I could show.",
              "Regulated or uncertain claims are flagged for a qualified reviewer.",
              "I noted the problem that appeared most often.",
            ],
          },
        ],
      },
    ],
    flashcards: [
      { id: "five-points-card", prompt: "What are the five points of the brand-safety checklist?", answer: "Claims, regulated topics, rights, voice, disclosure." },
      { id: "who-is-responsible-card", prompt: "Who is responsible for a claim in AI-written ad copy?", answer: "The brand, regardless of who or what wrote it." },
      { id: "regulated-topics-card", prompt: "Which topics go to a qualified reviewer before publishing?", answer: "Health, finance, legal, children and environmental claims." },
      { id: "three-fixes-card", prompt: "What are the three ways to deal with a problem in the copy?", answer: "Fix it (add evidence, rewrite in your voice), soften it, or remove it." },
      { id: "testimonials-card", prompt: "When can you publish a customer testimonial?", answer: "Only when it is real and you have the customer's permission." },
    ],
    reflection: { prompt: "Which checklist point do you think your team is most likely to miss, and how could you build that check into your publishing routine?", minLength: 40 },
    summary: [
      "AI copy tends to exaggerate and can invent statistics and testimonials; the brand is responsible for every claim.",
      "Review every piece with the five points: claims, regulated topics, rights, voice and disclosure.",
      "Fix, soften or remove each problem, and send regulated or uncertain claims to a qualified reviewer.",
    ],
    completion: [
      "All five checklist points answered for all three ads.",
      "Every unsupported claim removed, softened or backed by evidence you could show.",
      "Regulated or uncertain claims flagged for a qualified reviewer.",
    ],
    safetyNote: "This is a required safety topic for AI for Marketing. Local advertising rules apply and override this general checklist.",
  },
];
