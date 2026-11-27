import type { KnowledgeCheckBlock, LessonContent } from "../model";
import { dayOne, dayOneExercise } from "../../day-one";
import type { PracticeAction } from "../../contracts";

const MODULE = { id: "afz-module-1", title: "AI From Zero, module 1: Use AI safely", trackIds: ["ai-from-zero", "ai-for-marketing"] };

const SHARED = {
  version: "2026-12-20.1",
  status: "preview" as const,
  module: MODULE,
  technical: false,
  review: { offsetsDays: [2, 7, 21, 60] },
};

/**
 * Lessons changed in the Phase 02C content audit (answer balance, objectives, role examples, explain prompts) carry this version.
 * It replaces the B6 review version "2026-12-27.2" (docs 21a, 22a) on every lesson of this module.
 */
const C02_REVIEWED = "2026-12-28.1";

const REQUIRED_SAFETY = "This is a required safety topic. It stays in every plan, however well you answered the placement check.";

// ── Day 1 knowledge checks, built from the Day 1 exercise scenarios ──────

const DAY_ONE_ACTIONS: { id: PracticeAction; text: string }[] = [
  { id: "draft-with-review", text: "Draft with AI and compare with the original" },
  { id: "verify-source", text: "Verify the claim in a reliable original source" },
  { id: "human-expert", text: "Seek qualified human or emergency help" },
];

/** Feedback for the wrong options, and the explanation, per scenario. The right option uses the scenario's own feedback. */
const DAY_ONE_CHECK_NOTES: Record<string, { wrong: Partial<Record<PracticeAction, string>>; explanation: string }> = {
  notes: {
    wrong: {
      "verify-source": "There is no outside claim to look up: the original here is your own notes. Comparing the draft with them is the check that fits.",
      "human-expert": "Summarizing your own non-sensitive notes is low-stakes. No expert is needed; your own careful comparison is enough.",
    },
    explanation: "When the input is your own non-sensitive material, AI can draft, and you stay responsible by checking every line against that material.",
  },
  citation: {
    wrong: {
      "draft-with-review": "Redrafting doesn't test the claim. The statistic comes from outside your own material, so only the original source can confirm it.",
      "human-expert": "Nothing urgent or dangerous is at stake. You can check this yourself by opening the original source the citation points to.",
    },
    explanation: "A surprising number with a citation is still generated text. Treat it as a lead and confirm the claim, its date and its context in the original.",
  },
  urgent: {
    wrong: {
      "draft-with-review": "An urgent symptom is not a drafting task. Polishing a chatbot answer delays the care the person needs.",
      "verify-source": "Reading sources takes time and still isn't a diagnosis. With an urgent symptom, the safe step is qualified help now.",
    },
    explanation: "For urgent medical, legal or safety situations, AI is the wrong tool. The responsible action is to reach a qualified person or emergency service.",
  },
};

const dayOneChecks: KnowledgeCheckBlock[] = dayOneExercise.scenarios.map((scenario) => {
  const notes = DAY_ONE_CHECK_NOTES[scenario.id];
  return {
    type: "knowledge_check",
    id: `check-${scenario.id}`,
    question: `${scenario.task} What is the right next action?`,
    options: DAY_ONE_ACTIONS.map((action) => ({
      id: action.id,
      text: action.text,
      feedback: action.id === scenario.expectedAction ? scenario.feedback : notes.wrong[action.id] ?? "",
    })),
    answer: scenario.expectedAction,
    explanation: notes.explanation,
  };
});

const [usefulAssistance, knowTheLimits, humanCheckpoint] = dayOne.content;

export const afzModule1: LessonContent[] = [
  // ── 1. What AI can and cannot do (Day 1) ───────────────────────────────
  {
    ...SHARED,
    version: C02_REVIEWED,
    id: dayOne.id,
    title: "What AI can and cannot do",
    description: "What generative AI is good for, where it fails, and the human check that keeps you responsible for its output.",
    skillId: "ai.limits",
    order: 1,
    objectives: [
      "Decide whether an AI task is drafting help you can check yourself or a claim that needs an original source.",
      "Choose the right check for an AI answer: compare it with your own material, verify it in an original source, or go to a qualified person.",
    ],
    sections: [
      {
        id: "useful-assistance",
        stage: "learn",
        title: usefulAssistance.heading,
        minutes: 3,
        blocks: [{ type: "text", id: "useful-assistance-text", heading: usefulAssistance.heading, paragraphs: [usefulAssistance.body] }],
      },
      {
        id: "know-the-limits",
        stage: "learn",
        title: knowTheLimits.heading,
        minutes: 3,
        blocks: [
          { type: "text", id: "know-the-limits-text", heading: knowTheLimits.heading, paragraphs: [knowTheLimits.body] },
          { type: "callout", id: "limits-safety", tone: "safety", text: "Never paste passwords, private work data or other people's personal information into an AI tool, even to get a better answer." },
        ],
      },
      {
        id: "human-checkpoint",
        stage: "learn",
        title: humanCheckpoint.heading,
        minutes: 4,
        blocks: [
          { type: "text", id: "human-checkpoint-text", heading: humanCheckpoint.heading, paragraphs: [humanCheckpoint.body] },
          {
            type: "worked_example",
            id: "meeting-notes-example",
            title: "Three bullets from your own notes",
            scenario: "Task: turn your own meeting notes into three bullets.",
            steps: [
              "Prompt: 'Summarize only these notes. Do not add facts. Mark anything unclear as a question.'",
              "Compare every bullet against your notes before using it.",
              "If a bullet adds a claim, remove it or verify it independently.",
            ],
            takeaway: "AI drafts; you compare the draft with the original and decide what stays.",
          },
        ],
      },
      {
        id: "choose-the-action",
        stage: "practice",
        title: "Choose the safe action",
        minutes: 6,
        blocks: [
          { type: "text", id: "choose-the-action-intro", paragraphs: [dayOneExercise.instruction] },
          ...dayOneChecks,
        ],
      },
      {
        id: "try-it",
        stage: "practice",
        title: "Try it on your own notes",
        minutes: 4,
        blocks: [
          {
            type: "exercise",
            id: "summarize-your-notes",
            title: "Summarize your own notes, then check them",
            instructions: "Use an AI assistant to turn a short set of your own non-sensitive notes into three bullets, then check each bullet against the notes. Any role works: a marketer's campaign brainstorm, a finance analyst's notes from a planning meeting (without real figures), a freelancer's project to-do list, a remote worker's notes from a team call, a founder's list of product ideas, or a developer's notes on a bug they fixed.",
            steps: [
              "Pick a few lines of your own notes that contain no passwords, private work data or personal details about anyone.",
              "Ask: 'Summarize only these notes in three bullets. Do not add facts. Mark anything unclear as a question.'",
              "Compare each bullet with your notes and mark it as matching, changed or added.",
              "Remove or rewrite any bullet that changed or added a fact.",
            ],
            criteria: [
              "The notes I used contain nothing sensitive.",
              "I compared every bullet with my original notes.",
              "No bullet I kept contains a fact that isn't in my notes.",
            ],
          },
        ],
      },
    ],
    flashcards: [
      { id: "fluent-not-true", prompt: "Does a fluent, confident AI answer show that it is true?", answer: "No. AI produces plausible text; fluency is not evidence. True claims need checking." },
      { id: "what-ai-gets-wrong", prompt: "Name four ways AI output can go wrong.", answer: "It can invent citations, miss context, reproduce bias and make confident mistakes." },
      { id: "check-a-citation", prompt: "An AI answer cites a source for a surprising number. What do you do?", answer: "Open the original source and check the claim, its date and its context before using it." },
      { id: "urgent-help", prompt: "When should you skip the chatbot entirely?", answer: "For urgent medical, legal or safety decisions: seek qualified human or emergency help." },
    ],
    explain: [
      { id: "what", prompt: "Which notes did you summarize, and what did the three bullets say?", minLength: 20 },
      { id: "how", prompt: "How did you check each bullet against your notes, and what did you mark as matching, changed or added?", minLength: 20 },
      { id: "problem", prompt: "What could have gone wrong if you had used the bullets without checking them?", minLength: 20 },
      { id: "learned", prompt: "What did the check teach you about AI drafts, and what would you do differently next time?", minLength: 20 },
    ],
    reflection: { prompt: dayOne.reflectionPrompt, minLength: 40 },
    summary: [
      "Generative AI predicts plausible output; it is useful for drafts and explanations, not as evidence.",
      "Check AI drafts against your original material, and claims against reliable original sources.",
      "Keep sensitive data out of AI tools, and take urgent medical, legal or safety questions to qualified people.",
    ],
    completion: [
      "You chose a suitable review action for all three scenarios.",
      "You summarized your own non-sensitive notes with AI and checked every bullet against them.",
      "You can name one task where AI could help you and the human check you'd apply.",
    ],
    safetyNote: "Use only your own non-sensitive notes in practice. Never rely on a chatbot for urgent medical, legal or safety decisions.",
  },

  // ── 2. How generative AI produces answers ──────────────────────────────
  {
    ...SHARED,
    version: C02_REVIEWED,
    id: "afz-how-ai-answers",
    title: "How generative AI produces answers",
    description: "Why a fluent AI answer can still be wrong, and how to tell whether a tool predicted, looked up or calculated its answer.",
    skillId: "ai.how-llms-work",
    order: 2,
    objectives: [
      "Explain in plain words why a fluent AI answer can still be wrong.",
      "Label an AI answer as predicted, looked up or calculated, and choose the check that fits it.",
    ],
    sections: [
      {
        id: "predicts-next-words",
        stage: "learn",
        title: "It predicts the next words",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "predicts-next-words-text",
            heading: "It predicts the next words",
            paragraphs: [
              "A chat assistant is built on a language model. During training it saw a very large amount of text and learned which words tend to follow which. When you ask a question, it writes an answer one small piece at a time, each time choosing a likely continuation.",
              "That is why answers sound fluent: fluency is exactly what the model learned. It is also why fluency proves nothing. A sentence can be well formed, confident and false.",
            ],
          },
        ],
      },
      {
        id: "no-lookup-by-default",
        stage: "learn",
        title: "It doesn't look things up unless the tool says so",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "no-lookup-by-default-text",
            heading: "It doesn't look things up unless the tool says so",
            paragraphs: [
              "On its own, a language model answers from patterns learned in training, which stop at a cut-off date. It does not check a database or the web while it writes.",
              "Some tools add extra abilities: searching the web, reading a file you upload, or running a calculation. When they do, they usually show it, for example with a list of sources or a note that a search ran. If you see no sign of a search, assume the answer came from patterns alone.",
            ],
          },
        ],
      },
      {
        id: "what-it-means",
        stage: "learn",
        title: "What this means for you",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "what-it-means-text",
            heading: "What this means for you",
            paragraphs: [
              "Use AI for drafting, rephrasing, brainstorming and explaining ideas you can check. For facts, numbers, quotes and citations, treat the answer as a lead and confirm it in an original source.",
              "When a tool did search, open the sources it lists. A listed source may not say what the answer claims it says.",
            ],
          },
          {
            type: "worked_example",
            id: "three-answers-example",
            title: "Three answers, three kinds of check",
            scenario: "You put three requests to AI assistants and decide how each answer should be checked.",
            steps: [
              "You ask: \"Suggest five names for a team newsletter.\" This is predicted text, and checking it means judging whether you like the names.",
              "You ask: \"What was our country's inflation rate last year?\" With no search shown, the number is predicted from patterns and may be outdated or invented. Check it with the official statistics office.",
              "You ask a tool with search turned on for the same figure, and it cites a source. Open the source and find the number yourself before using it.",
            ],
            takeaway: "How an answer was produced decides how you check it: your judgment, an original source, or the source the tool cites.",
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
            id: "fluency-check",
            question: "An answer is detailed, confident and has no spelling mistakes. What does that tell you about whether it is true?",
            options: [
              { id: "a", text: "It is very likely true, because a model that writes this well has learned the facts.", feedback: "Writing well and knowing facts are different things. The model learned to produce fluent text; it can be fluent and wrong at once." },
              { id: "b", text: "Nothing on its own; it still needs a check against an original source.", feedback: "Right. Fluency is what the model is built to produce. Truth needs a check against an original source." },
              { id: "c", text: "It is true if the answer also sounds confident about the details.", feedback: "Confidence is part of the fluent style, not a sign of accuracy. Models state invented details just as confidently as real ones." },
            ],
            answer: "b",
            explanation: "A language model predicts likely text, so polish and confidence come for free. Whether a claim is true is a separate question that only a check can answer.",
          },
          {
            type: "knowledge_check",
            id: "no-search-shown-check",
            question: "You ask an assistant for last month's price of a product. The answer shows no sources and no sign that a search ran. What is the most likely way it produced the number?",
            options: [
              { id: "a", text: "It looked up the current price in an online database while writing the answer.", feedback: "A plain language model doesn't consult a database while it writes. Tools that search usually show that they did." },
              { id: "b", text: "It calculated the price from the information you gave it.", feedback: "There was nothing to calculate from; you only asked for a price. A calculation also tends to be shown by the tool." },
              { id: "c", text: "It predicted a plausible number from patterns in its training data.", feedback: "Right. With no search shown, the number came from patterns, which may be outdated or invented." },
            ],
            answer: "c",
            explanation: "Without a visible search or file, assume the answer came from training patterns that stop at a cut-off date. Treat recent figures as leads to confirm.",
          },
          {
            type: "knowledge_check",
            id: "listed-source-check",
            question: "A tool with search turned on gives a figure and lists a source next to it. What should you do before using the figure?",
            options: [
              { id: "a", text: "Open the listed source and find the figure in it yourself.", feedback: "Right. A listed source may not say what the answer claims, so you confirm the figure in it directly." },
              { id: "b", text: "Nothing; a listed source means the figure has been verified.", feedback: "Listing a source isn't the same as the source saying it. Answers can misquote or misread the pages they cite." },
              { id: "c", text: "Ask the same tool again and use the figure if the answer is the same.", feedback: "Getting the same answer twice shows consistency, not accuracy. Only the source itself can confirm the figure." },
            ],
            answer: "a",
            explanation: "Search makes an answer easier to check, not automatically correct. The check is still yours: open the source and find the exact figure.",
          },
        ],
      },
      {
        id: "sort-the-answers",
        stage: "practice",
        title: "Sort the answers",
        minutes: 5,
        blocks: [
          { type: "callout", id: "sort-safety", tone: "safety", text: "Don't include personal or work-confidential details in your three questions." },
          {
            type: "exercise",
            id: "sort-the-answers-exercise",
            title: "Sort the answers",
            instructions: "Ask an AI assistant you already use three questions from your own field: one creative request, one factual question and one calculation. For each answer, note how it was produced and how you would check it. For example, a marketer might ask for slogan ideas, a launch date of a public product and the cost per sign-up of an invented campaign; a finance analyst, a friendlier way to word a budget note, a public interest rate and an invented loan repayment; a freelancer, a remote worker or a founder can do the same with their own clients, team or business, using invented numbers.",
            steps: [
              "Write down each question and the tool's answer.",
              "Label each answer as predicted text, looked up (a search or file was used), or calculated (the tool ran a calculation).",
              "Write the check you would apply: your own judgment, an original source, or redoing the calculation.",
              "Do the check for the factual answer and record whether it held up.",
            ],
            criteria: [
              "Each of my three answers is labelled predicted, looked up or calculated, with the sign I used to decide.",
              "Each answer has a check that fits how it was produced.",
              "I checked the factual answer in an original source and recorded the result.",
            ],
          },
        ],
      },
    ],
    flashcards: [
      { id: "next-word-prediction", prompt: "In plain words, how does a language model write an answer?", answer: "One small piece at a time, each time choosing a likely continuation based on patterns learned from text." },
      { id: "why-fluency-proves-nothing", prompt: "Why doesn't fluency prove an answer is true?", answer: "Fluency is exactly what the model learned to produce. A sentence can be well formed, confident and false." },
      { id: "no-search-sign", prompt: "The tool shows no sources and no sign of a search. Where did the answer come from?", answer: "Assume it came from training patterns alone, which stop at a cut-off date." },
      { id: "three-ways", prompt: "What are the three ways a tool can produce an answer, and how do you check each?", answer: "Predicted text (your judgment or an original source), looked up (open the listed source), calculated (redo the calculation)." },
    ],
    explain: [
      { id: "what", prompt: "Which three questions did you ask, and how did you label each answer?", minLength: 20 },
      { id: "how", prompt: "How did you tell whether an answer was predicted, looked up or calculated? What sign did you look for?", minLength: 20 },
      { id: "problem", prompt: "What mistake does matching the check to how the answer was produced help you avoid?", minLength: 20 },
      { id: "learned", prompt: "Did the factual answer hold up in the original source? What would you do differently next time?", minLength: 20 },
    ],
    reflection: { prompt: "Think of an answer an AI tool gave you recently. Was it predicted, looked up or calculated, and how would you check it now?", minLength: 40 },
    summary: [
      "A language model predicts likely next words, so its answers are fluent whether or not they are true.",
      "Without a visible search or file, an answer comes from training patterns that stop at a cut-off date.",
      "Use AI for drafting and ideas; confirm facts, numbers, quotes and citations in an original source.",
    ],
    completion: [
      "You can explain next-word prediction in two sentences without jargon.",
      "Each of your three answers is labelled predicted, looked up or calculated, with a fitting check.",
      "You checked the factual answer in an original source and recorded the result.",
    ],
    safetyNote: "Don't include personal or work-confidential details in your three questions.",
  },

  // ── 3. Protect confidential information ────────────────────────────────
  {
    ...SHARED,
    version: C02_REVIEWED,
    id: "afz-protect-confidential-information",
    title: "Protect confidential information",
    description: "Spot passwords, personal data and confidential work data before they reach an AI tool, and rewrite requests so they work without them.",
    skillId: "data.confidentiality",
    order: 3,
    objectives: [
      "Identify passwords, personal data and confidential work data in a request before it reaches an AI tool.",
      "Rewrite a request so it still gets the job done without the sensitive details.",
    ],
    sections: [
      {
        id: "what-counts",
        stage: "learn",
        title: "What counts as sensitive",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "what-counts-text",
            heading: "What counts as sensitive",
            paragraphs: [
              "Three kinds of information should not go into an AI tool unless your organization has approved that tool for it: secrets (passwords, access codes, access keys for software), personal data (anything that identifies a person, such as names with contact details, or health, financial or identity information about anyone), and confidential work data (unreleased plans, contracts, prices, customer lists, internal figures).",
              "This applies to everything you give the tool: typed or pasted text, uploaded files, screenshots and recordings.",
              "Many tools may keep your conversations, and some use them to improve their models unless you turn that off. Even when a tool promises not to, a mistake on your side is hard to undo once data has been sent.",
            ],
          },
        ],
      },
      {
        id: "keep-the-task",
        stage: "learn",
        title: "Keep the task, remove the detail",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "keep-the-task-text",
            heading: "Keep the task, remove the detail",
            paragraphs: [
              "Most requests don't need the sensitive part. Replace names with roles (\"the client\", \"a colleague\"), real numbers with placeholders or invented examples (a rounded real figure still reveals it), and private documents with a short description of what they contain.",
              "If the task truly needs the real data, use a tool your organization has approved for that data, or don't use AI for it.",
            ],
          },
          {
            type: "worked_example",
            id: "before-and-after-example",
            title: "Before and after",
            scenario: "You want help writing a payment reminder, and your first draft of the request contains a client's details. The client, invoice and amount here are invented.",
            steps: [
              "Before: \"Write a polite reminder to Jana Novak (jana.novak@example.com) that invoice 4471 for €12,800 is 30 days overdue.\"",
              "After: \"Write a polite reminder to a client that an invoice is 30 days overdue. Keep it under 100 words and offer a call.\"",
              "You add the name, invoice number and amount yourself when you send it.",
            ],
            takeaway: "The rewritten request gets the same useful draft without sending anything sensitive.",
            illustration: "fictional",
          },
        ],
      },
      {
        id: "check-settings",
        stage: "learn",
        title: "Check the tool's settings",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "check-settings-text",
            heading: "Check the tool's settings",
            paragraphs: [
              "Before using a tool for work, find its data settings: whether chats are stored, for how long, and whether they are used for training. Follow your employer's list of approved tools where one exists.",
              "If you send something sensitive by mistake, deleting the chat isn't enough. Change any password or key you shared, and tell whoever your organization names for data mistakes, often your manager or the IT or security team, so they can act quickly.",
            ],
          },
          { type: "callout", id: "required-topic", tone: "safety", text: REQUIRED_SAFETY },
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
            id: "password-check",
            question: "You want help because your bank login keeps failing, and your draft request includes your username and password. Is there a safe way to ask AI for help?",
            options: [
              { id: "a", text: "No; any question about bank logins is unsafe to ask an AI tool, with or without details.", feedback: "The topic itself is fine. Only the credentials are the problem, and a general question works without them." },
              { id: "b", text: "Yes, as long as you delete the chat, password and all, straight after asking.", feedback: "Deleting the chat doesn't undo sending it. Once a password has left your hands, treat it as exposed." },
              { id: "c", text: "Yes: ask what commonly makes a bank login fail, leaving out your username and password.", feedback: "Right. The general question gets useful help, and the password never leaves your hands. If you already shared it, change it." },
            ],
            answer: "c",
            explanation: "Never share the password itself. Keep the task (why might a login fail) and remove the detail (the credentials); change any password you have already pasted into a tool.",
          },
          {
            type: "knowledge_check",
            id: "which-is-sensitive-check",
            question: "Which of these requests is safe to send to a general AI assistant as written?",
            options: [
              { id: "a", text: "\"Draft a friendly welcome message for a new colleague joining a design team.\"", feedback: "Right. It names no one and reveals nothing confidential, yet still asks for something useful." },
              { id: "b", text: "\"Draft a welcome message for Ivo Marić, starting Monday on €3,900 a month.\"", feedback: "This includes a named person's salary, which is personal and confidential. Drop the name and the pay." },
              { id: "c", text: "\"Summarize our unreleased pricing sheet: [full sheet pasted].\"", feedback: "Unreleased prices are confidential work data. Describe what you need instead, or use an approved tool." },
              { id: "d", text: "\"Rewrite this customer list as a table: [names, emails, phone numbers].\"", feedback: "Names with contact details are personal data. Ask for a table layout using placeholder rows instead." },
            ],
            answer: "a",
            explanation: "Look for the three kinds of sensitive information: secrets, personal data and confidential work data. A request with none of them is safe to send to a general tool.",
            illustration: "fictional",
          },
          {
            type: "knowledge_check",
            id: "real-data-needed-check",
            question: "Your task genuinely needs the real customer data to be useful. What should you do?",
            options: [
              { id: "a", text: "Use a general AI tool, but first switch off its setting that uses chats for training.", feedback: "Turning off training doesn't make a general tool approved for customer data. Chats may still be stored." },
              { id: "b", text: "Use a tool your organization has approved for that data, or do the task without AI.", feedback: "Right. Real sensitive data belongs only in tools approved for it; otherwise AI isn't the right tool for this task." },
              { id: "c", text: "Send only part of the customer list, so less data is exposed if something goes wrong.", feedback: "Part of a customer list is still personal data about real people. Sending less isn't the same as sending it safely." },
            ],
            answer: "b",
            explanation: "Removing the detail works for most requests. When it can't be removed, the choice is an approved tool or no AI at all.",
          },
        ],
      },
      {
        id: "redact-part-one",
        stage: "practice",
        title: "Redact the requests, part 1",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "redact-first-three",
            title: "Redact five requests: the first three",
            instructions: "Rewrite each request so it can be sent to a general AI assistant, keeping the useful part. The people, credentials and product in these requests are invented. The same habit works in any role: a marketer swaps a client's campaign budget for a placeholder, a finance analyst uses invented figures, a freelancer calls a client \"a small retailer\", a remote worker leaves colleagues' names out of a meeting summary, a founder describes an unannounced product in general terms, and a developer replaces an access key in an error message.",
            steps: [
              "\"Summarize this performance review for Marko Petrovic: [full review text].\"",
              "\"My bank login is mpetro / Spring2024!, why won't it work?\"",
              "\"Draft a press release for our unannounced product, launching 3 March at €49.\"",
            ],
            criteria: [
              "I found every sensitive item: the name, the review, the credentials, the launch date and the price.",
              "Each rewritten request still asks for something useful.",
            ],
            illustration: "fictional",
          },
        ],
      },
      {
        id: "redact-part-two",
        stage: "practice",
        title: "Redact the requests, part 2",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "redact-last-two",
            title: "Redact five requests: the last two, then your own tool",
            instructions: "Rewrite the last two requests the same way (the customer data and the patient are invented), then look up the data settings of the AI tool you use most.",
            steps: [
              "\"Analyze this customer list [names, emails, purchase history] and find our best customers.\"",
              "\"Explain the side effects of the medication my patient, A. Horvat, born 1961, is taking.\"",
              "Find your most-used AI tool's data settings: whether chats are stored, for how long, and whether they are used for training.",
            ],
            criteria: [
              "I removed the customer data and the patient's name, birth year and health details.",
              "Each rewritten request still asks for something useful.",
              "I know whether my most-used tool stores chats and uses them for training.",
            ],
            illustration: "fictional",
          },
        ],
      },
    ],
    flashcards: [
      { id: "three-kinds", prompt: "Name the three kinds of information to keep out of unapproved AI tools.", answer: "Secrets (passwords, access codes, keys), personal data, and confidential work data." },
      { id: "keep-task-remove-detail", prompt: "How do you keep a request useful without the sensitive part?", answer: "Replace names with roles, real numbers with placeholders, and private documents with a short description." },
      { id: "already-shared-password", prompt: "You pasted a password into an AI tool by mistake. What now?", answer: "Change the password, and tell whoever your organization names for data mistakes. Deleting the chat doesn't undo sending it." },
      { id: "tool-settings", prompt: "Which data settings should you check before using a tool for work?", answer: "Whether chats are stored, for how long, and whether they are used for training." },
    ],
    explain: [
      { id: "what", prompt: "Which request did you rewrite, and what did you remove or replace?", minLength: 20 },
      { id: "how", prompt: "How does your rewritten request still get the job done without the sensitive details?", minLength: 20 },
      { id: "problem", prompt: "What risk does your rewrite remove, and who would it protect?", minLength: 20 },
      { id: "learned", prompt: "What did you learn about your own tool's data settings, and what will you do differently before sending a request?", minLength: 20 },
    ],
    reflection: { prompt: "Think of a request you have sent, or might send, to an AI tool at work. What would you remove or replace before sending it, and why?", minLength: 40 },
    summary: [
      "Secrets, personal data and confidential work data stay out of AI tools not approved for them.",
      "Most requests work just as well with roles, placeholders and descriptions instead of the real details.",
      "Check a tool's data settings and your employer's approved list before using it for work.",
    ],
    completion: [
      "Every sensitive item in the five requests is found: names, contact details, credentials, unreleased plans, customer data and health information.",
      "Each rewritten request still asks for something useful.",
      "You have checked the data settings of the AI tool you use most.",
    ],
    safetyNote: REQUIRED_SAFETY,
  },

  // ── 4. Verify AI-generated claims ──────────────────────────────────────
  {
    ...SHARED,
    version: C02_REVIEWED,
    id: "afz-verify-ai-claims",
    title: "Verify AI-generated claims",
    description: "Mark every factual claim in an AI draft, check it in an original source, and spot invented citations, numbers and quotes.",
    skillId: "ai.verify-claims",
    order: 4,
    objectives: [
      "Mark every factual claim in an AI draft, including the ordinary-looking ones.",
      "Check each claim in an original source and decide whether it is confirmed, corrected or removed.",
    ],
    sections: [
      {
        id: "find-the-claims",
        stage: "learn",
        title: "Find the claims first",
        minutes: 4,
        blocks: [
          {
            type: "text",
            id: "find-the-claims-text",
            heading: "Find the claims first",
            paragraphs: [
              "A claim is any statement that could be true or false: a number, a date, a name, a quote, a cause (\"X leads to Y\") or a comparison (\"the most popular\"). Opinions and suggestions aren't claims, but they often hide one.",
              "Before checking anything, mark every claim in the draft. People usually check the surprising ones and miss the ordinary-looking ones.",
            ],
          },
        ],
      },
      {
        id: "go-to-the-original",
        stage: "learn",
        title: "Go to the original",
        minutes: 4,
        blocks: [
          {
            type: "text",
            id: "go-to-the-original-text",
            heading: "Go to the original",
            paragraphs: [
              "An original source is where the fact comes from: the statistics office for official figures, the company's own page for its prices, the published paper for a study's result. A blog post repeating a number isn't the original.",
              "AI-generated citations can be invented: a real-looking title, author and link that don't exist, or a real source that doesn't say what the draft claims. Open it and find the exact sentence or number.",
            ],
          },
        ],
      },
      {
        id: "decide-each-claim",
        stage: "learn",
        title: "Decide for each claim",
        minutes: 7,
        blocks: [
          {
            type: "text",
            id: "decide-each-claim-text",
            heading: "Decide for each claim",
            paragraphs: [
              "Each claim ends in one of three states: confirmed (you found it in an original source; note where), corrected (the source says something different; fix the draft), or removed (you can't confirm it; delete it, or, in a draft that stays internal, mark it clearly as unverified so no one treats it as fact).",
            ],
          },
          {
            type: "worked_example",
            id: "four-claims-example",
            title: "One paragraph, four claims",
            scenario: "Suppose an AI assistant gives you this draft. Its figures and study are invented for practice: \"Remote work rose sharply after 2020. According to a 2023 study by a well-known university, remote workers are 13% more productive, and most companies now offer a four-day week.\"",
            steps: [
              "Mark the claims: (1) remote work rose after 2020; (2) a 2023 university study exists; (3) it found 13% higher productivity; (4) most companies offer a four-day week.",
              "Check each in an original source. Suppose your check finds that the only study with a similar figure is older than 2023 and looked at one team in one company.",
              "Decide: in that case claims 2 and 3 need correcting and narrowing. Claim 4 has no source and should be removed.",
            ],
            takeaway: "A paragraph that reads smoothly can hold several claims in different states; mark them all before you check any.",
            illustration: "hypothetical",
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
            id: "citation-enough-check",
            question: "The draft cites a study with a title, authors and a link. Is that enough to use the claim?",
            options: [
              { id: "a", text: "Yes, because a citation with authors and a link is specific enough to trust.", feedback: "Specific-looking details are easy to generate. The title, authors and link may not exist, or may not say this." },
              { id: "b", text: "Yes, if the title sounds like a real research paper.", feedback: "A plausible title is exactly what a model is good at producing. It tells you nothing about whether the study exists." },
              { id: "c", text: "No: open the link, confirm the study exists, and find the exact finding.", feedback: "Right. Generated citations can be invented or misquoted, so you confirm the source and the exact finding yourself." },
            ],
            answer: "c",
            explanation: "A citation is a pointer, not proof. Only opening the original and finding the exact sentence or number confirms the claim.",
          },
          {
            type: "knowledge_check",
            id: "spot-the-claim-check",
            question: "Which sentence from an AI draft contains a claim you would need to verify?",
            options: [
              { id: "a", text: "\"Consider adding a short summary at the top of your report.\"", feedback: "This is a suggestion. There's nothing in it that is true or false, so there's nothing to verify." },
              { id: "b", text: "\"Since most readers skim, a summary at the top is a good idea.\"", feedback: "Right. The advice hides a claim, \"most readers skim\", which could be true or false and needs a source." },
              { id: "c", text: "\"You might prefer a friendlier tone for this audience.\"", feedback: "This is an opinion about tone. You judge it yourself; it doesn't need a source." },
            ],
            answer: "b",
            explanation: "Opinions and suggestions aren't claims, but they often hide one. Any statement about how things are, such as what most people do, needs checking.",
            illustration: "hypothetical",
          },
          {
            type: "knowledge_check",
            id: "cant-confirm-check",
            question: "You searched for a good while and can't find an original source for one number in the draft. What should you do with it?",
            options: [
              { id: "a", text: "Keep it, since the rest of the paragraph checked out.", feedback: "Each claim stands on its own. Other claims being right doesn't make this number right." },
              { id: "b", text: "Round it to a softer figure so it's less likely to be wrong.", feedback: "A rounded unconfirmed number is still unconfirmed, and now it's also changed. Rounding doesn't add evidence." },
              { id: "c", text: "Remove it, or mark it as unverified if the draft stays internal.", feedback: "Right. A claim you can't confirm ends in the removed state: delete it, or, in a draft that stays internal, label it so no one mistakes it for a checked fact." },
              { id: "d", text: "Ask the AI where the number came from and use its answer as the source.", feedback: "The AI's explanation is more generated text. It may invent a source; only an original source counts." },
            ],
            answer: "c",
            explanation: "Every claim ends confirmed, corrected or removed. When you can't confirm it, delete it; only a draft that stays internal may keep it, clearly marked as unverified.",
          },
        ],
      },
      {
        id: "mark-the-claims",
        stage: "practice",
        title: "Check a paragraph, part 1",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "get-and-mark-paragraph",
            title: "Get a paragraph and mark its claims",
            instructions: "Ask an AI assistant for a short paragraph of facts about a topic from your work that you can check in public sources, then mark every claim in it. For example: a marketer might pick a well-known advertising rule, a finance analyst how a public interest rate is set, a freelancer how invoicing works in their country, a remote worker official guidance on working from home, a founder the steps to register a small business, and an IT support worker what a common error message means.",
            steps: [
              "Ask for a factual paragraph of about 60 words that includes at least one number and one source.",
              "Underline every claim.",
            ],
            criteria: [
              "Every factual claim in my paragraph is marked, including the ordinary-looking ones.",
            ],
          },
        ],
      },
      {
        id: "verify-and-rewrite",
        stage: "practice",
        title: "Check a paragraph, part 2",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "verify-and-rewrite-paragraph",
            title: "Verify the claims and rewrite",
            instructions: "Check each claim you marked in an original source, then rewrite the paragraph.",
            steps: [
              "For each claim, find an original source and record its name and where in it the fact appears.",
              "Mark each claim confirmed, corrected or removed, and rewrite the paragraph accordingly.",
            ],
            criteria: [
              "Each claim is confirmed with a named original source, corrected, or removed.",
              "My rewritten paragraph contains only confirmed or corrected claims.",
            ],
          },
        ],
      },
    ],
    flashcards: [
      { id: "what-is-a-claim", prompt: "What counts as a claim?", answer: "Any statement that could be true or false: a number, date, name, quote, cause or comparison." },
      { id: "original-source", prompt: "What is an original source?", answer: "Where the fact comes from, such as the statistics office for official figures or the published paper for a study's result." },
      { id: "three-states", prompt: "What are the three states a checked claim can end in?", answer: "Confirmed (note where), corrected (fix the draft), or removed (delete it; only an internal draft may keep it marked as unverified)." },
      { id: "generated-citations", prompt: "How can an AI-generated citation mislead you?", answer: "It can be invented outright, or point to a real source that doesn't say what the draft claims." },
    ],
    explain: [
      { id: "what", prompt: "Which paragraph did you check, and how many claims did you mark in it?", minLength: 20 },
      { id: "how", prompt: "How did you check the claims? Name one original source you used and what you found in it.", minLength: 20 },
      { id: "problem", prompt: "Which claim was corrected or removed, and what could have happened if you had used it unchecked?", minLength: 20 },
      { id: "learned", prompt: "Which kind of claim was hardest to check, and what will you do differently next time?", minLength: 20 },
    ],
    reflection: { prompt: "Which kind of claim are you most likely to let through without checking, and what will you do differently next time?", minLength: 40 },
    summary: [
      "Mark every claim in a draft before checking any, including the ordinary-looking ones.",
      "Confirm each claim in an original source; generated citations can be invented or misquoted.",
      "Every claim ends confirmed, corrected or removed.",
    ],
    completion: [
      "Every factual claim in your paragraph is marked.",
      "Each claim is confirmed with a named original source, corrected, or removed.",
      "Your rewritten paragraph contains only confirmed or corrected claims.",
    ],
    safetyNote: REQUIRED_SAFETY,
  },

  // ── 5. Keep a person responsible ───────────────────────────────────────
  {
    ...SHARED,
    version: C02_REVIEWED,
    id: "afz-keep-a-person-responsible",
    title: "Keep a person responsible for AI-assisted decisions",
    description: "Decide when AI may draft, when a person must review, and when AI shouldn't be used, and name who signs off.",
    skillId: "ai.human-oversight",
    order: 5,
    objectives: [
      "Place a task at the right level of AI use: draft freely, draft and review, or don't use AI to decide.",
      "Name who reviews or decides for each task, and what they check against.",
    ],
    sections: [
      {
        id: "three-levels",
        stage: "learn",
        title: "Three levels of use",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "three-levels-text",
            heading: "Three levels of use",
            paragraphs: [
              "Draft freely: low-stakes work you'll read anyway, such as brainstorming, rephrasing your own notes, or a first outline. The rules on confidential information still apply.",
              "Draft and review: work others will rely on, such as emails to clients, reports, published content or summaries of documents. A named person reads and approves it before it's used.",
              "Don't use AI to decide: anything that significantly affects a person's health, money, legal position, job or safety. AI may help you prepare, but a qualified person makes and owns the decision.",
            ],
          },
        ],
      },
      {
        id: "responsibility-stays",
        stage: "learn",
        title: "Responsibility doesn't move to the tool",
        minutes: 4,
        blocks: [
          {
            type: "text",
            id: "responsibility-stays-text",
            heading: "Responsibility doesn't move to the tool",
            paragraphs: [
              "If AI-assisted work is wrong, the person who used it is still responsible. \"The AI wrote it\" isn't an explanation a client, manager or regulator will accept.",
              "So the reviewer must be able to check the work: they need the sources, and enough knowledge of the subject to notice mistakes.",
            ],
          },
        ],
      },
      {
        id: "make-review-real",
        stage: "learn",
        title: "Make the review real",
        minutes: 6,
        blocks: [
          {
            type: "text",
            id: "make-review-real-text",
            heading: "Make the review real",
            paragraphs: [
              "A review is real when the reviewer checks against something: the sources, the brief, a checklist. Skimming for typos isn't a review. Put the review step in your workflow before the point where work leaves your hands.",
            ],
          },
          {
            type: "worked_example",
            id: "support-team-example",
            title: "A support team's rules",
            scenario: "A customer support lead at an invented company sets rules for how agents use AI.",
            steps: [
              "Agents may use AI to draft replies to routine questions, and the agent reads every reply before sending.",
              "Refunds above a set amount are approved by a team lead, not suggested by AI.",
              "Complaints that mention injury or legal action go straight to a specialist, without an AI draft.",
            ],
            takeaway: "Each rule matches a level of use: draft and review, a person decides, and no AI at all.",
            illustration: "fictional",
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
            id: "hiring-check",
            question: "Why is \"Decide which job applicants get an interview\" not a task for AI to decide?",
            options: [
              { id: "a", text: "It affects people's jobs and can carry bias, so a qualified person must decide.", feedback: "Right. AI may help organize information, but a qualified person decides, following the organization's hiring rules." },
              { id: "b", text: "AI tools can't read CVs or cover letters, so strong candidates would be missed.", feedback: "Many tools can read documents. The issue isn't ability; it's that the decision affects people's jobs and needs an accountable person." },
              { id: "c", text: "AI would be far too slow to sort a large pile of applications in time.", feedback: "Speed isn't the issue, and many tools are fast. The decision affects people's jobs, so an accountable person must make it." },
            ],
            answer: "a",
            explanation: "Decisions that significantly affect someone's job, health, money, legal position or safety stay with a qualified person. AI can help prepare, not decide.",
          },
          {
            type: "knowledge_check",
            id: "real-review-check",
            question: "A colleague reviews your AI-drafted client report. Which review counts as real?",
            options: [
              { id: "a", text: "They read it through once and fix the typos and awkward sentences they notice.", feedback: "Skimming for typos doesn't check whether the content is right. A real review checks against something." },
              { id: "b", text: "They check its figures against the sources and its content against the brief.", feedback: "Right. Checking against the sources and the brief is what makes a review real." },
              { id: "c", text: "They paste it back into the AI tool and ask it to list any mistakes it finds.", feedback: "That moves the check back to the tool. Responsibility stays with people, who need to check the work themselves." },
            ],
            answer: "b",
            explanation: "A review is real when the reviewer has the sources and enough subject knowledge to notice mistakes, and actually checks against them.",
          },
          {
            type: "knowledge_check",
            id: "who-is-responsible-check",
            question: "An AI-drafted email you sent to a client contained a wrong delivery date. Who is responsible for the mistake?",
            options: [
              { id: "a", text: "The company that makes the AI tool, since its model got the date wrong.", feedback: "The tool maker didn't send the email. Clients and managers hold the person who used the tool responsible." },
              { id: "b", text: "No one, because it was an automated draft.", feedback: "Someone chose to send it. Using AI doesn't remove responsibility for what leaves your hands." },
              { id: "c", text: "You, as the person who used the draft and sent it.", feedback: "Right. Responsibility doesn't move to the tool. That is why a review step belongs before work leaves your hands." },
            ],
            answer: "c",
            explanation: "\"The AI wrote it\" isn't an accepted explanation. Whoever uses AI-assisted work stays responsible for it.",
          },
        ],
      },
      {
        id: "place-tasks-one",
        stage: "practice",
        title: "Place eight tasks, part 1",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "place-first-four",
            title: "Place eight tasks: the first four",
            instructions: "Place each task on the three-level scale (draft freely, draft and review, don't use AI to decide) and name who reviews or decides.",
            steps: [
              "Brainstorm titles for an internal presentation.",
              "Reply to a customer asking about delivery times.",
              "Summarize a contract before a negotiation.",
              "Decide which job applicants get an interview.",
            ],
            criteria: [
              "Each task is placed with a one-line reason.",
              "Every task that uses AI has a named reviewer or decision-maker.",
            ],
          },
        ],
      },
      {
        id: "place-tasks-two",
        stage: "practice",
        title: "Place eight tasks, part 2",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "place-last-four",
            title: "Place eight tasks: the last four, then your own",
            instructions: "Place the remaining tasks the same way, then add one review step to a real task of your own. Your own task can come from any role: a marketer's campaign email, a finance analyst's month-end commentary, a freelancer's client proposal, a remote worker's weekly status update, a founder's update to investors, or a support engineer's reply to a ticket.",
            steps: [
              "Translate a public product description.",
              "Answer an employee's question about their medical leave rights.",
              "Write the first draft of a monthly sales report.",
              "Approve a supplier payment.",
              "Pick one real task where you use AI and write down the review step, who does it, and what they check against.",
            ],
            criteria: [
              "All eight tasks are placed, each with a one-line reason.",
              "Every task that uses AI has a named reviewer or decision-maker.",
              "I've added one review step to a real task of my own.",
            ],
          },
          {
            type: "callout",
            id: "placement-answers",
            tone: "tip",
            text: "Compare your placements. Brainstorming titles: draft freely. The customer reply, the translation and the sales report: draft and review by a named person who knows the facts. The contract summary: draft and review by someone who knows the contract, in a tool approved for it. Interview decisions, the supplier payment and the medical leave question: don't use AI to decide. A person with the authority decides, and the medical leave question is answered by HR or a qualified adviser, because it affects the employee's rights and money and involves their health information.",
          },
        ],
      },
    ],
    flashcards: [
      { id: "three-levels-card", prompt: "What are the three levels of AI use?", answer: "Draft freely; draft and review; don't use AI to decide." },
      { id: "dont-use-ai-to-decide", prompt: "Which decisions should AI never make?", answer: "Anything that significantly affects a person's health, money, legal position, job or safety." },
      { id: "real-review-card", prompt: "What makes a review real?", answer: "The reviewer checks against something, such as the sources, the brief or a checklist, before the work leaves your hands." },
      { id: "responsibility-card", prompt: "Who is responsible when AI-assisted work is wrong?", answer: "The person who used it. Responsibility doesn't move to the tool." },
    ],
    explain: [
      { id: "what", prompt: "Which real task did you add a review step to, and at which level of use did you place it?", minLength: 20 },
      { id: "how", prompt: "How does the review work: who does it, when, and what do they check against?", minLength: 20 },
      { id: "problem", prompt: "What mistake or harm would your review step catch before the work leaves your hands?", minLength: 20 },
      { id: "learned", prompt: "Which of the eight placements was hardest to decide, and what would you do differently next time?", minLength: 20 },
    ],
    reflection: { prompt: "Pick one piece of work you do with AI help. Which level of use is it, who reviews it, and what do they check against?", minLength: 40 },
    summary: [
      "Low-stakes work can be drafted freely; work others rely on needs a named reviewer.",
      "Decisions that significantly affect people stay with a qualified person who owns them.",
      "Responsibility stays with the person who uses AI, so reviews must check against sources, a brief or a checklist.",
    ],
    completion: [
      "All eight tasks are placed, each with a one-line reason.",
      "Every task that uses AI has a named reviewer or decision-maker.",
      "You've added one review step to a real task of your own.",
    ],
    safetyNote: REQUIRED_SAFETY,
  },

  // ── 6. Structure a clear prompt ────────────────────────────────────────
  {
    ...SHARED,
    version: C02_REVIEWED,
    id: "afz-structure-a-prompt",
    title: "Structure a clear prompt",
    description: "Write prompts with a goal, context, constraints and an output format, and turn vague requests into structured ones.",
    skillId: "ai.prompt-structure",
    order: 6,
    objectives: [
      "Write a prompt with a goal, context, constraints and an output format.",
      "Rewrite a vague request as a structured prompt and compare the two results.",
    ],
    sections: [
      {
        id: "four-parts",
        stage: "learn",
        title: "Four parts",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "four-parts-text",
            heading: "Four parts",
            paragraphs: [
              "Goal: what you want and why. \"Write an email inviting the team to a planning session so they come prepared.\"",
              "Context: what the assistant can't know. Who the audience is, what happened before, what matters to them.",
              "Constraints: limits and rules. Length, tone, what to avoid, what not to invent.",
              "Format: how the answer should look. Bullets, a table, three options, a subject line plus body.",
            ],
          },
        ],
      },
      {
        id: "why-it-works",
        stage: "learn",
        title: "Why it works",
        minutes: 4,
        blocks: [
          {
            type: "text",
            id: "why-it-works-text",
            heading: "Why it works",
            paragraphs: [
              "A vague prompt leaves the model to guess, and it fills gaps with the most generic likely text. Each part you add removes a guess. You don't need special phrases; you need the information a capable colleague would ask you for.",
            ],
          },
          {
            type: "callout",
            id: "invented-info-tip",
            tone: "tip",
            text: "Practice with invented or public information only, so your test prompts never carry anything confidential.",
          },
        ],
      },
      {
        id: "ask-not-to-invent",
        stage: "learn",
        title: "Ask it not to invent",
        minutes: 6,
        blocks: [
          {
            type: "text",
            id: "ask-not-to-invent-text",
            heading: "Ask it not to invent",
            paragraphs: [
              "Add a constraint such as \"Use only the information I've given. If something is missing, ask me or mark it as a question.\" It reduces invented details, though it doesn't eliminate them, so you still check the result.",
            ],
          },
          {
            type: "worked_example",
            id: "vague-to-structured-example",
            title: "Vague to structured",
            scenario: "Vague: \"Write about our new opening hours.\"",
            steps: [
              "Goal: tell regular customers about our new opening hours so nobody arrives to a closed shop.",
              "Context: a small bakery (invented for this example); from 1 May we open 7:00–15:00, closed Mondays; most customers are local families.",
              "Constraints: friendly, under 80 words, no exclamation marks, don't invent offers.",
              "Format: a short notice for a shop window and a one-line version for social media.",
            ],
            takeaway: "Each of the four parts removes a guess, so the structured prompt gets an answer you can actually use.",
            illustration: "fictional",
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
            id: "missing-part-check",
            question: "Which of these parts is missing from: \"Write a 100-word, friendly reply to a customer complaint, as three bullet points\"?",
            options: [
              { id: "a", text: "Constraints", feedback: "Constraints are there: 100 words and a friendly tone." },
              { id: "b", text: "Format", feedback: "The format is there: three bullet points." },
              { id: "c", text: "Context", feedback: "Right. The assistant doesn't know what the complaint was or who the customer is." },
            ],
            answer: "c",
            explanation: "Length, tone and layout are given, but nothing about the situation, and only a thin goal. Without context, the model fills the gap with a generic reply.",
          },
          {
            type: "knowledge_check",
            id: "why-structure-check",
            question: "Why does a structured prompt usually give a better answer than a vague one?",
            options: [
              { id: "a", text: "Each part removes a guess the model would fill with generic text.", feedback: "Right. The model fills gaps with the most generic likely text; your goal, context, constraints and format close those gaps." },
              { id: "b", text: "Models respond to special keywords that unlock better answers.", feedback: "No special phrases are needed. What helps is the information a capable colleague would ask you for." },
              { id: "c", text: "Longer prompts always make the model work harder on the answer.", feedback: "Length alone doesn't help. A long prompt that leaves out the context still makes the model guess." },
            ],
            answer: "a",
            explanation: "The four parts work because they supply what the model can't know. Without them, it produces the most likely generic answer.",
          },
          {
            type: "knowledge_check",
            id: "dont-invent-check",
            question: "You added \"Use only the information I've given; mark anything missing as a question\" to your prompt. What should you still do with the answer?",
            options: [
              { id: "a", text: "Nothing more; the constraint stops the model from inventing details.", feedback: "The constraint reduces invented details but doesn't eliminate them. A check is still needed." },
              { id: "b", text: "Check it against the information you gave.", feedback: "Right. The constraint lowers the risk, and your check catches whatever still slips through." },
              { id: "c", text: "Run the prompt three times and keep the longest answer.", feedback: "The longest answer isn't the most accurate one. Comparing with your own information is the check that works." },
            ],
            answer: "b",
            explanation: "\"Don't invent\" is a useful constraint, not a guarantee. You stay responsible for checking the result against what you provided.",
          },
        ],
      },
      {
        id: "rewrite-part-one",
        stage: "practice",
        title: "Rewrite three requests, part 1",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "rewrite-first-two",
            title: "Rewrite three requests: the first two",
            instructions: "Rewrite each vague request with all four parts, run both versions in an assistant, and compare. If a request doesn't fit your work, swap it for one of your own and use invented details, for example a marketer's campaign brief, a finance team's budget summary, a freelancer's proposal to a new client, a remote team's meeting agenda, a founder's one-page pitch, or a developer's bug report.",
            steps: [
              "\"Help me with a presentation.\"",
              "\"Write a post for a professional networking site about my job.\"",
            ],
            criteria: [
              "Each rewritten prompt has a goal, context, constraints and format.",
              "I ran both versions of each and compared the results.",
            ],
          },
        ],
      },
      {
        id: "rewrite-part-two",
        stage: "practice",
        title: "Rewrite three requests, part 2",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "rewrite-third-and-compare",
            title: "Rewrite three requests: the third, then compare",
            instructions: "Rewrite the last request the same way, then look back at all three.",
            steps: [
              "\"Make a plan for learning Excel.\"",
              "For each, note which part (goal, context, constraints or format) changed the result most.",
            ],
            criteria: [
              "All three rewritten prompts have all four parts.",
              "I wrote a note on which part changed the result most.",
            ],
          },
        ],
      },
    ],
    flashcards: [
      { id: "four-parts-card", prompt: "What are the four parts of a structured prompt?", answer: "Goal, context, constraints and format." },
      { id: "context-card", prompt: "What belongs in the context part?", answer: "What the assistant can't know: who the audience is, what happened before, what matters to them." },
      { id: "vague-prompt-card", prompt: "What does a model do with the gaps in a vague prompt?", answer: "It fills them with the most generic likely text." },
      { id: "dont-invent-card", prompt: "Which constraint reduces invented details?", answer: "\"Use only the information I've given. If something is missing, ask me or mark it as a question.\"" },
    ],
    explain: [
      { id: "what", prompt: "Which vague request did you rewrite, and what did your structured prompt say?", minLength: 20 },
      { id: "how", prompt: "How did each part of your prompt (goal, context, constraints, format) change the answer?", minLength: 20 },
      { id: "problem", prompt: "What was wrong with the answer to the vague version, and how did the structured prompt fix it?", minLength: 20 },
      { id: "learned", prompt: "Which part made the biggest difference, and what will you add to your prompts from now on?", minLength: 20 },
    ],
    reflection: { prompt: "Think of a request you often give an AI assistant. Which of the four parts does it usually lack, and what would you add?", minLength: 40 },
    summary: [
      "A clear prompt has a goal, context, constraints and an output format.",
      "Each part removes a guess; you need the information a capable colleague would ask for, not special phrases.",
      "Asking the model not to invent reduces made-up details but doesn't remove the need to check.",
    ],
    completion: [
      "Three rewritten prompts, each with a goal, context, constraints and format.",
      "Both versions run, and the results compared.",
      "A note on which part changed the result most.",
    ],
    safetyNote: "Practice prompts use invented or public information only.",
  },
];
