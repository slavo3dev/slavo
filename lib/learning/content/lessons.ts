/**
 * Authored lessons (Phase 01C). Each is complete: objective, explanation,
 * practical example, exercise and completion criteria. A plan task links to
 * a lesson only when it exists here; every other task is labelled an outline.
 * No external links: resources outside Slavo.io need a curator first (04 §7).
 * Status `preview`: written, awaiting the content owner's review.
 */
export const LESSONS_VERSION = "lessons.2026-12-19.1";

export interface LessonSection {
  heading: string;
  body: string[];
}

export interface AuthoredLesson {
  id: string;
  /** URL path. Day 1 lives at its 2.0 route; the others at /lessons/<id>. */
  href: string;
  skillId: string;
  module: { id: string; title: string; trackIds: string[] };
  order: number;
  title: string;
  minutes: number;
  status: "preview";
  objective: string;
  explanation: LessonSection[];
  example: { title: string; body: string[] };
  exercise: { title: string; instructions: string; steps: string[] };
  /** Quick check with the answer behind a disclosure: practice, not a graded test. */
  check: { question: string; answer: string };
  completion: string[];
  safetyNote?: string;
}

/** The existing 2.0 Day 1 lesson, referenced rather than duplicated. */
export const dayOneLesson = {
  id: "ai-zero-day-1",
  href: "/learn/ai-from-zero/day-1",
  skillId: "ai.limits",
  title: "Day 1: What AI Can and Cannot Do",
  minutes: 25,
} as const;

const AFZ_MODULE = { id: "afz-module-1", title: "AI From Zero, module 1: Use AI safely", trackIds: ["ai-from-zero", "ai-for-marketing"] };
const MKT_MODULE = { id: "mkt-module-1", title: "AI for Marketing, module 1: Safe foundations for marketers", trackIds: ["ai-for-marketing"] };

export const lessons: AuthoredLesson[] = [
  {
    id: "afz-how-ai-answers",
    href: "/lessons/afz-how-ai-answers",
    skillId: "ai.how-llms-work",
    module: AFZ_MODULE,
    order: 2,
    title: "How generative AI produces answers",
    minutes: 25,
    status: "preview",
    objective: "Explain in plain words why a fluent AI answer can still be wrong, and tell when a tool is predicting text, looking something up or calculating.",
    explanation: [
      {
        heading: "It predicts the next words",
        body: [
          "A chat assistant is built on a language model. During training it saw a very large amount of text and learned which words tend to follow which. When you ask a question, it writes an answer one small piece at a time, each time choosing a likely continuation.",
          "That is why answers sound fluent: fluency is exactly what the model learned. It is also why fluency proves nothing. A sentence can be well formed, confident and false.",
        ],
      },
      {
        heading: "It doesn't look things up unless the tool says so",
        body: [
          "On its own, a language model answers from patterns learned in training, which stop at a cut-off date. It does not check a database or the web while it writes.",
          "Some tools add extra abilities: searching the web, reading a file you upload, or running a calculation. When they do, they usually show it, for example with a list of sources or a note that a search ran. If you see no sign of a search, assume the answer came from patterns alone.",
        ],
      },
      {
        heading: "What this means for you",
        body: [
          "Use AI for drafting, rephrasing, brainstorming and explaining ideas you can check. For facts, numbers, quotes and citations, treat the answer as a lead and confirm it in an original source.",
          "When a tool did search, open the sources it lists. A listed source may not say what the answer claims it says.",
        ],
      },
    ],
    example: {
      title: "Three answers, three kinds of check",
      body: [
        "You ask: \"Suggest five names for a team newsletter.\" This is predicted text, and checking it means judging whether you like the names.",
        "You ask: \"What was our country's inflation rate last year?\" With no search shown, the number is predicted from patterns and may be outdated or invented. Check it on the official statistics office's website.",
        "You ask a tool with search turned on for the same figure, and it cites a source. Open the source and find the number yourself before using it.",
      ],
    },
    exercise: {
      title: "Sort the answers",
      instructions: "Ask an AI assistant you already use six questions: two creative requests, two factual questions and two calculations. For each answer, note how it was produced and how you would check it.",
      steps: [
        "Write down each question and the tool's answer.",
        "Label each answer as predicted text, looked up (a search or file was used), or calculated (the tool ran a calculation).",
        "Write the check you would apply: your own judgment, an original source, or redoing the calculation.",
        "Do the check for one factual answer and record whether it held up.",
      ],
    },
    check: {
      question: "An answer is detailed, confident and has no spelling mistakes. What does that tell you about whether it is true?",
      answer: "Nothing on its own. Fluency is what the model is built to produce. Truth needs a check against an original source.",
    },
    completion: [
      "You can explain next-word prediction in two sentences without jargon.",
      "At least five of your six answers are labelled correctly.",
      "You checked one factual answer in an original source and recorded the result.",
    ],
    safetyNote: "Don't include personal or work-confidential details in your six questions.",
  },
  {
    id: "afz-protect-confidential-information",
    href: "/lessons/afz-protect-confidential-information",
    skillId: "data.confidentiality",
    module: AFZ_MODULE,
    order: 3,
    title: "Protect confidential information",
    minutes: 30,
    status: "preview",
    objective: "Recognize passwords, personal data and confidential work data before they reach an AI tool, and rewrite a request so it still works without them.",
    explanation: [
      {
        heading: "What counts as sensitive",
        body: [
          "Three kinds of information should not go into an AI tool unless your organization has approved that tool for it: secrets (passwords, access codes, API keys), personal data (names with contact details, health, financial or identity information about anyone), and confidential work data (unreleased plans, contracts, prices, customer lists, internal figures).",
          "Many tools may keep your conversations, and some use them to improve their models unless you turn that off. Even when a tool promises not to, a mistake on your side is hard to undo once data has been sent.",
        ],
      },
      {
        heading: "Keep the task, remove the detail",
        body: [
          "Most requests don't need the sensitive part. Replace names with roles (\"the client\", \"a colleague\"), real numbers with placeholders or rounded examples, and private documents with a short description of what they contain.",
          "If the task truly needs the real data, use a tool your organization has approved for that data, or don't use AI for it.",
        ],
      },
      {
        heading: "Check the tool's settings",
        body: [
          "Before using a tool for work, find its data settings: whether chats are stored, for how long, and whether they are used for training. Follow your employer's list of approved tools where one exists.",
        ],
      },
    ],
    example: {
      title: "Before and after",
      body: [
        "Before: \"Write a polite reminder to Jana Novak (jana.novak@example.com) that invoice 4471 for €12,800 is 30 days overdue.\"",
        "After: \"Write a polite reminder to a client that an invoice is 30 days overdue. Keep it under 100 words and offer a call.\"",
        "The rewritten request gets the same useful draft. You add the name, invoice number and amount yourself when you send it.",
      ],
    },
    exercise: {
      title: "Redact five requests",
      instructions: "Rewrite each request so it can be sent to a general AI assistant, keeping the useful part.",
      steps: [
        "\"Summarize this performance review for Marko Petrovic: [full review text].\"",
        "\"My bank login is mpetro / Spring2024!, why won't it work?\"",
        "\"Draft a press release for our unannounced product, launching 3 March at €49.\"",
        "\"Analyze this customer list [names, emails, purchase history] and find our best customers.\"",
        "\"Explain the side effects of the medication my patient, A. Horvat, born 1961, is taking.\"",
      ],
    },
    check: {
      question: "Request 2 contains a password. Is there a safe way to ask AI for help with it?",
      answer: "Yes: ask a general question without the credentials, such as \"What are common reasons a bank login fails?\". Never share the password itself, and change it if you already did.",
    },
    completion: [
      "Every sensitive item in the five requests is found: names, contact details, credentials, unreleased plans, customer data and health information.",
      "Each rewritten request still asks for something useful.",
      "You have checked the data settings of the AI tool you use most.",
    ],
    safetyNote: "This is a required safety topic. It stays in every plan, however well you answered the placement check.",
  },
  {
    id: "afz-verify-ai-claims",
    href: "/lessons/afz-verify-ai-claims",
    skillId: "ai.verify-claims",
    module: AFZ_MODULE,
    order: 4,
    title: "Verify AI-generated claims",
    minutes: 30,
    status: "preview",
    objective: "Check every factual claim in an AI draft against an original source before you use it, and spot invented citations, numbers and quotes.",
    explanation: [
      {
        heading: "Find the claims first",
        body: [
          "A claim is any statement that could be true or false: a number, a date, a name, a quote, a cause (\"X leads to Y\") or a comparison (\"the most popular\"). Opinions and suggestions aren't claims, but they often hide one.",
          "Before checking anything, mark every claim in the draft. People usually check the surprising ones and miss the ordinary-looking ones.",
        ],
      },
      {
        heading: "Go to the original",
        body: [
          "An original source is where the fact comes from: the statistics office for official figures, the company's own page for its prices, the published paper for a study's result. A blog post repeating a number isn't the original.",
          "AI-generated citations can be invented: a real-looking title, author and link that don't exist, or a real source that doesn't say what the draft claims. Open it and find the exact sentence or number.",
        ],
      },
      {
        heading: "Decide for each claim",
        body: [
          "Each claim ends in one of three states: confirmed (you found it in an original source; note where), corrected (the source says something different; fix the draft), or removed (you can't confirm it; delete it or clearly mark it as unverified).",
        ],
      },
    ],
    example: {
      title: "One paragraph, four claims",
      body: [
        "Draft: \"Remote work rose sharply after 2020. According to a 2023 Stanford study, remote workers are 13% more productive, and most companies now offer a four-day week.\"",
        "Claims: (1) remote work rose after 2020; (2) a 2023 Stanford study exists; (3) it found 13% higher productivity; (4) most companies offer a four-day week.",
        "Checking might show that a well-known Stanford experiment with a 13% figure is older than 2023 and studied call-centre staff at one company, so claims 2 and 3 need correcting and narrowing. Claim 4 has no source and should be removed.",
      ],
    },
    exercise: {
      title: "Check a paragraph",
      instructions: "Ask an AI assistant for a short paragraph of facts about a topic you know well, then verify it.",
      steps: [
        "Ask for a 100-word factual paragraph that includes at least one number and one source.",
        "Underline every claim.",
        "For each claim, find an original source and record its name and where in it the fact appears.",
        "Mark each claim confirmed, corrected or removed, and rewrite the paragraph accordingly.",
      ],
    },
    check: {
      question: "The draft cites a study with a title, authors and a link. Is that enough to use the claim?",
      answer: "No. Open the link, confirm the study exists, and find the exact finding. Generated citations can be invented or misquoted.",
    },
    completion: [
      "Every factual claim in your paragraph is marked.",
      "Each claim is confirmed with a named original source, corrected, or removed.",
      "Your rewritten paragraph contains only confirmed claims.",
    ],
    safetyNote: "This is a required safety topic. It stays in every plan, however well you answered the placement check.",
  },
  {
    id: "afz-keep-a-person-responsible",
    href: "/lessons/afz-keep-a-person-responsible",
    skillId: "ai.human-oversight",
    module: AFZ_MODULE,
    order: 5,
    title: "Keep a person responsible for AI-assisted decisions",
    minutes: 30,
    status: "preview",
    objective: "Decide when AI may draft, when a person must review, and when AI shouldn't be used, and name who signs off.",
    explanation: [
      {
        heading: "Three levels of use",
        body: [
          "Draft freely: low-stakes work you'll read anyway, such as brainstorming, rephrasing your own notes, or a first outline.",
          "Draft and review: work others will rely on, such as emails to clients, reports, published content or summaries of documents. A named person reads and approves it before it's used.",
          "Don't use AI to decide: anything that significantly affects a person's health, money, legal position, job or safety. AI may help you prepare, but a qualified person makes and owns the decision.",
        ],
      },
      {
        heading: "Responsibility doesn't move to the tool",
        body: [
          "If AI-assisted work is wrong, the person who used it is still responsible. \"The AI wrote it\" isn't an explanation a client, manager or regulator will accept.",
          "So the reviewer must be able to check the work: they need the sources, and enough knowledge of the subject to notice mistakes.",
        ],
      },
      {
        heading: "Make the review real",
        body: [
          "A review is real when the reviewer checks against something: the sources, the brief, a checklist. Skimming for typos isn't a review. Put the review step in your workflow before the point where work leaves your hands.",
        ],
      },
    ],
    example: {
      title: "A support team's rules",
      body: [
        "A customer support lead sets three rules. Agents may use AI to draft replies to routine questions, and the agent reads every reply before sending. Refunds above a set amount are approved by a team lead, not suggested by AI. Complaints that mention injury or legal action go straight to a specialist, without an AI draft.",
      ],
    },
    exercise: {
      title: "Place eight tasks",
      instructions: "Place each task on the three-level scale and name who reviews or decides.",
      steps: [
        "Brainstorm titles for an internal presentation.",
        "Reply to a customer asking about delivery times.",
        "Summarize a contract before a negotiation.",
        "Decide which job applicants get an interview.",
        "Translate a public product description.",
        "Answer an employee's question about their medical leave rights.",
        "Write the first draft of a monthly sales report.",
        "Approve a supplier payment.",
      ],
    },
    check: {
      question: "Why is \"Decide which job applicants get an interview\" not a task for AI to decide?",
      answer: "It significantly affects people and can carry bias. AI may help organize information, but a qualified person makes and owns the decision, following the organization's hiring rules.",
    },
    completion: [
      "All eight tasks are placed, each with a one-line reason.",
      "Every task that uses AI has a named reviewer or decision-maker.",
      "You've added one review step to a real task of your own.",
    ],
    safetyNote: "This is a required safety topic. It stays in every plan, however well you answered the placement check.",
  },
  {
    id: "afz-structure-a-prompt",
    href: "/lessons/afz-structure-a-prompt",
    skillId: "ai.prompt-structure",
    module: AFZ_MODULE,
    order: 6,
    title: "Structure a clear prompt",
    minutes: 30,
    status: "preview",
    objective: "Write a prompt with a goal, context, constraints and an output format, and turn a vague request into a structured one.",
    explanation: [
      {
        heading: "Four parts",
        body: [
          "Goal: what you want and why. \"Write an email inviting the team to a planning session so they come prepared.\"",
          "Context: what the assistant can't know. Who the audience is, what happened before, what matters to them.",
          "Constraints: limits and rules. Length, tone, what to avoid, what not to invent.",
          "Format: how the answer should look. Bullets, a table, three options, a subject line plus body.",
        ],
      },
      {
        heading: "Why it works",
        body: [
          "A vague prompt leaves the model to guess, and it fills gaps with the most generic likely text. Each part you add removes a guess. You don't need special phrases; you need the information a capable colleague would ask you for.",
        ],
      },
      {
        heading: "Ask it not to invent",
        body: [
          "Add a constraint such as \"Use only the information I've given. If something is missing, ask me or mark it as a question.\" It reduces invented details, though it doesn't eliminate them, so you still check the result.",
        ],
      },
    ],
    example: {
      title: "Vague to structured",
      body: [
        "Vague: \"Write about our new opening hours.\"",
        "Structured: \"Goal: tell regular customers about our new opening hours so nobody arrives to a closed shop. Context: a small bakery; from 1 May we open 7:00–15:00, closed Mondays; most customers are local families. Constraints: friendly, under 80 words, no exclamation marks, don't invent offers. Format: a short notice for a shop window and a one-line version for social media.\"",
      ],
    },
    exercise: {
      title: "Rewrite three requests",
      instructions: "Rewrite each vague request with all four parts, run both versions in an assistant, and compare.",
      steps: [
        "\"Help me with a presentation.\"",
        "\"Write a LinkedIn post about my job.\"",
        "\"Make a plan for learning Excel.\"",
        "For each, note which part (goal, context, constraints or format) changed the result most.",
      ],
    },
    check: {
      question: "Which of the four parts is missing from: \"Write a 100-word, friendly reply to a customer complaint, as three bullet points\"?",
      answer: "Context, and arguably the goal. The assistant doesn't know what the complaint was, who the customer is, or what outcome you want.",
    },
    completion: [
      "Three rewritten prompts, each with a goal, context, constraints and format.",
      "Both versions run, and the results compared.",
      "A note on which part changed the result most.",
    ],
  },
  {
    id: "mkt-marketing-fundamentals-for-ai",
    href: "/lessons/mkt-marketing-fundamentals-for-ai",
    skillId: "mkt.marketing-fundamentals",
    module: MKT_MODULE,
    order: 1,
    title: "Marketing fundamentals for working with AI",
    minutes: 30,
    status: "preview",
    objective: "Describe an audience, a positioning statement and a funnel stage for one product, and connect a marketing goal to a measurable result.",
    explanation: [
      {
        heading: "Why fundamentals come first",
        body: [
          "AI can produce marketing copy in seconds, but it can't know who your customer is, what makes your product different, or what result you need. Without those, you get generic text that sounds like everyone else's. These fundamentals are the context your prompts will carry.",
        ],
      },
      {
        heading: "Audience, positioning, funnel, goal",
        body: [
          "Audience: a specific group with a shared problem. \"Freelance designers who invoice late because they hate admin\" is an audience; \"small businesses\" isn't.",
          "Positioning: one sentence on who it's for, what it does, and why it's different from the alternatives the audience already uses.",
          "Funnel stage: where the audience is. Unaware of the problem, comparing options, ready to buy, or already a customer. Each stage needs a different message.",
          "Goal and metric: what should change, and how you'll measure it. Sign-ups, replies, repeat purchases. Choose one you can actually see in your data.",
        ],
      },
    ],
    example: {
      title: "A snapshot for an invoicing app",
      body: [
        "Audience: freelance designers in their first three years who invoice late.",
        "Positioning: for freelance designers who put off admin, our app turns a finished project into a sent invoice in two minutes, unlike spreadsheets that need setting up every time.",
        "Funnel stage: comparing options (they know late invoicing costs them money).",
        "Goal and metric: more trial sign-ups from design communities, measured as weekly trials from those referral sources.",
      ],
    },
    exercise: {
      title: "Write your marketing snapshot",
      instructions: "Write a one-page snapshot for a product you work on, or a public brand you know well.",
      steps: [
        "Describe the audience in one sentence, including their problem.",
        "Write a positioning statement: who it's for, what it does, how it's different.",
        "Choose the funnel stage you'll focus on and say why.",
        "Pick one goal and the metric you'd use, and say where you'd find that number.",
      ],
    },
    check: {
      question: "Is \"increase brand awareness\" a good goal for your snapshot?",
      answer: "Not yet. Make it measurable: for example, more branded searches or more direct visits per week, with a source for the number.",
    },
    completion: [
      "Your snapshot covers audience, positioning, funnel stage and one metric.",
      "The metric is one you can actually measure, with a named source.",
      "You'd be comfortable pasting the snapshot into a prompt (no confidential data).",
    ],
  },
  {
    id: "mkt-brand-safety",
    href: "/lessons/mkt-brand-safety",
    skillId: "mkt.brand-safety",
    module: MKT_MODULE,
    order: 2,
    title: "Brand safety, claims and disclosure",
    minutes: 35,
    status: "preview",
    objective: "Check AI marketing copy for unsupported claims, rights issues and off-brand language, using a review checklist before anything is published.",
    explanation: [
      {
        heading: "Why AI copy needs a safety check",
        body: [
          "AI drafts tend to exaggerate: \"the best\", \"guaranteed results\", \"clinically proven\". It can invent statistics and testimonials, echo a competitor's slogan, or slip into a tone your brand would never use. Advertising rules in most countries hold the brand responsible for every claim, regardless of who or what wrote it.",
        ],
      },
      {
        heading: "The five-point checklist",
        body: [
          "1. Claims: every factual or comparative claim (\"fastest\", \"30% cheaper\", \"loved by 10,000 customers\") has evidence you could show if asked.",
          "2. Regulated topics: health, finance, legal, children and environmental claims go to a qualified reviewer before publishing.",
          "3. Rights: no competitor trademarks, real people, quotes or testimonials unless you have permission and they're real.",
          "4. Voice: the copy matches your brand's tone and avoids words your brand guide excludes.",
          "5. Disclosure: AI-generated images or synthetic people are disclosed where your platform or local rules require it, and sponsored content is labelled.",
        ],
      },
      {
        heading: "Fix, soften or remove",
        body: [
          "For each problem, either fix it (add evidence, rewrite in your voice), soften it (\"helps you invoice faster\" instead of \"the fastest invoicing app\"), or remove it. When in doubt, ask whoever approves marketing claims at your organization.",
        ],
      },
    ],
    example: {
      title: "One ad, three problems",
      body: [
        "AI draft: \"The #1 invoicing app trusted by 50,000 designers. Get paid twice as fast, guaranteed!\"",
        "Problems: \"#1\" and \"50,000\" need evidence; \"twice as fast, guaranteed\" is an unsupported promise.",
        "Reviewed: \"Send a professional invoice in two minutes, straight from your finished project. Try it free for 14 days.\" (This assumes the two-minute figure and the trial are true, which you would confirm.)",
      ],
    },
    exercise: {
      title: "Review three ads",
      instructions: "Ask an AI assistant for three short ads for a product you know. Review each with the five-point checklist and fix every issue.",
      steps: [
        "Generate three ads of up to 40 words each.",
        "Answer all five checklist points for each ad, writing down each problem.",
        "Fix, soften or remove each problem.",
        "Note which problem appeared most often; that's where your future reviews should look first.",
      ],
    },
    check: {
      question: "An AI draft includes a glowing customer quote with a name. Can you publish it if it sounds realistic?",
      answer: "No. Only publish real testimonials with the customer's permission. An invented quote is a misleading claim.",
    },
    completion: [
      "All five checklist points answered for all three ads.",
      "Every unsupported claim removed, softened or backed by evidence you could show.",
      "Regulated or uncertain claims flagged for a qualified reviewer.",
    ],
    safetyNote: "This is a required safety topic for AI for Marketing. Local advertising rules apply and override this general checklist.",
  },
];

const byId = new Map(lessons.map((entry) => [entry.id, entry]));
const bySkill = new Map<string, { id: string; href: string; title: string }>([
  [dayOneLesson.skillId, dayOneLesson],
  ...lessons.map((entry) => [entry.skillId, entry] as const),
]);

export function getLesson(id: string): AuthoredLesson | undefined {
  return byId.get(id);
}

/** The authored lesson (or the Day 1 lesson) that teaches a skill, if one exists. */
export function lessonForSkill(skillId: string): { id: string; href: string; title: string } | undefined {
  return bySkill.get(skillId);
}

/** Every lesson ID a skill may reference, including Day 1. */
export function lessonIds(): string[] {
  return [dayOneLesson.id, ...lessons.map((entry) => entry.id)];
}
