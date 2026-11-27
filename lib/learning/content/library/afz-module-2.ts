import type { LessonContent } from "../model";

/**
 * AI From Zero, module 2: Get useful results. Six no-code lessons, one per
 * skill, in the shared content model. Status `preview` until reviewed.
 * People, companies, tools and figures in examples are invented and carry an
 * `illustration` label.
 */
const MODULE = { id: "afz-module-2", title: "AI From Zero, module 2: Get useful results", trackIds: ["ai-from-zero", "ai-for-marketing"] };
/**
 * Lessons changed in the Phase 02C content audit (answer-length balance, role examples,
 * lesson-specific explain prompts) carry this version. All six were last at the B6 review
 * version "2026-12-27.2" (doc 22a, doc 21a).
 */
const C02_REVIEWED = "2026-12-28.1";
const REVIEW = { offsetsDays: [2, 7, 21, 60] };

export const afzModule2: LessonContent[] = [
  // ── 1. Give AI context and examples ────────────────────────────────────
  {
    id: "afz-give-context-and-examples",
    version: C02_REVIEWED,
    status: "preview",
    title: "Give AI context and examples",
    description: "Add background, audience and an example of good output to a prompt, and learn when an example helps and when it narrows or biases the result.",
    skillId: "ai.context-and-examples",
    module: MODULE,
    order: 1,
    objectives: ["Add the background, audience and purpose to a prompt", "Add a clearly labelled example of good output to a prompt", "Decide when an example helps and when it narrows or biases the result"],
    technical: false,
    sections: [
      {
        id: "what-context-does",
        stage: "learn",
        title: "What context does",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "context-intro",
            heading: "The assistant only knows what you tell it",
            paragraphs: [
              "An AI assistant has never met your team, your customers or your situation. When a request leaves those out, it fills the gaps with the most typical guess. That is why short requests tend to produce generic answers: polite, tidy and not quite about you.",
              "Context is the background a capable new colleague would need before starting the job. Three kinds matter most. Background: what is happening and why the task exists. Audience: who will read or use the result, what they already know and what they need from it. Purpose: what the result should achieve, such as getting a reply, explaining a change or helping someone decide.",
              "You don't need long paragraphs. Two or three plain sentences of context usually change the result more than any clever wording.",
            ],
          },
          {
            type: "callout",
            id: "context-new-colleague-tip",
            tone: "tip",
            text: "Before you send a request, ask yourself: if I handed this to a new colleague with no other information, what would they ask me first? Put those answers in the prompt.",
          },
        ],
      },
      {
        id: "adding-context-in-practice",
        stage: "learn",
        title: "Adding context in practice",
        minutes: 5,
        blocks: [
          {
            type: "worked_example",
            id: "bakery-hours-example",
            title: "An opening-hours email, before and after context",
            scenario: "Lena runs a small bakery called Hearth & Crumb (both invented for this example). From next month it will close on Mondays so the team can bake for wholesale orders. She wants to tell her regular customers by email.",
            steps: [
              "First request: \"Write an email about our new opening hours.\" The draft is cheerful and vague. It announces \"exciting changes\", never says which day is affected and could be from any shop.",
              "She adds background: \"From 1 March we will close on Mondays so the team can prepare wholesale orders. All other days stay the same.\" The draft now states the change clearly, but it reads like a corporate notice.",
              "She adds the audience and purpose: \"Readers are regular local customers, many of them older, who read email on their phones. The goal is that nobody turns up on a Monday to a closed door. Keep it short and warm.\" The new draft leads with the Monday closure, keeps sentences short and ends with a friendly thank-you.",
              "Lena checks the dates and days against her own plan before sending, and adds the shop's sign-off herself.",
            ],
            takeaway: "The wording of the request barely changed. What changed the result was background (what and why), audience (who reads it and how) and purpose (what must happen after they read it).",
            illustration: "fictional",
          },
        ],
      },
      {
        id: "examples-and-their-pull",
        stage: "learn",
        title: "Examples and their pull",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "examples-help",
            heading: "Show what good looks like",
            paragraphs: [
              "Some qualities are hard to describe but easy to show: a tone of voice, a structure, a level of detail. One short example of good output often does more than a paragraph of instructions. Label it clearly, for example: \"Here is an example of the style I want. Match its tone and length, not its topic.\"",
              "Examples help most when the format or voice matters and you already have a good sample: a past announcement that worked, a product description you like, a template your team uses.",
            ],
          },
          {
            type: "text",
            id: "examples-bias",
            heading: "When an example narrows or biases the result",
            paragraphs: [
              "The assistant copies examples closely, often more closely than you meant. Give it one sample and you may get the same opening line, the same structure and the same angle every time. If the example contains a mistake, a stereotype or an outdated fact, that gets copied too.",
              "To reduce the pull, say which qualities to copy and which to vary. Give two or three examples that differ from each other, so the assistant sees the range. And if you want genuinely new ideas, try the request without any example first, then add one only to fix the format.",
            ],
          },
          {
            type: "callout",
            id: "examples-safety",
            tone: "safety",
            text: "Examples you paste must be your own or public, and free of personal data. If your best sample is a real customer email or a colleague's message, rewrite it with invented names and details first, or describe its qualities instead.",
          },
        ],
      },
      {
        id: "context-checks",
        stage: "practice",
        title: "Check your understanding",
        minutes: 5,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-volunteer-note",
            question: "You ask an AI assistant for a welcome note for new volunteers at a community garden. The result is polite but generic. Which addition is most likely to improve it?",
            options: [
              { id: "a", text: "Add \"Make it warmer, more engaging and much more welcoming.\"", feedback: "Asking for \"warmer\" or \"more engaging\" gives the assistant no new information about your garden or your volunteers, so it will mostly reshuffle the same generic wording." },
              { id: "b", text: "Add what volunteers do on day one and that most are new to gardening.", feedback: "Right. This gives background and audience, so the note can speak to first-timers about the real first day instead of guessing." },
              { id: "c", text: "Ask for a longer note with more detail about gardening and the site.", feedback: "Length without context only adds more generic sentences. The assistant still doesn't know anything about your volunteers or their first day." },
              { id: "d", text: "Send the same request again and keep the better of the two drafts.", feedback: "A second try may vary the wording, but both drafts are built on the same missing information, so neither will be specific to your garden." },
            ],
            answer: "b",
            explanation: "Generic output usually means missing context. Background, audience and purpose give the assistant something specific to write about; vague quality words and length do not.",
          },
          {
            type: "knowledge_check",
            id: "check-example-pull",
            question: "You paste one past product announcement as an example and ask for five new ones. All five open with the same question and follow the same three-part structure as your example. What is the best next step?",
            options: [
              { id: "a", text: "Stop using examples for announcements, since they clearly limit the results.", feedback: "That throws away a useful technique. The example did transfer the tone; it just transferred the structure too, which you can control." },
              { id: "b", text: "Add more detail about your audience and leave the example as it is.", feedback: "Audience detail is useful, but it doesn't address the actual problem: the assistant is copying the example's pattern too closely." },
              { id: "c", text: "Say what to keep (tone, length) and what to vary, or give varied examples.", feedback: "Right. Naming what to copy and showing variety reduces the pull of a single example while keeping the tone you wanted." },
            ],
            answer: "c",
            explanation: "One example tends to be copied wholesale. Telling the assistant what to take from it, or offering several different examples, keeps the benefit and limits the narrowing.",
          },
          {
            type: "knowledge_check",
            id: "check-safe-example",
            question: "You want the assistant to match the tone of a reply you sent a customer last week. The reply includes the customer's name, order number and details of a health problem they mentioned. What should you do?",
            options: [
              { id: "a", text: "Rewrite it with invented details, or describe its tone, and use that.", feedback: "Right. You keep what makes the example useful, its tone and structure, without sending personal or health information to the tool." },
              { id: "b", text: "Paste it as it is, because you wrote the reply and know what it says.", feedback: "Writing it yourself doesn't make it yours to share: the name, order number and health details belong to the customer and shouldn't go into an AI tool." },
              { id: "c", text: "Remove the customer's name, then paste the rest as your example.", feedback: "The order number and health details can still identify the customer and are sensitive on their own. Removing just the name isn't enough." },
              { id: "d", text: "Skip examples entirely whenever a message involves a customer.", feedback: "That's safe but unnecessary. An invented or anonymized sample gives you the benefit of an example without the risk." },
            ],
            answer: "a",
            explanation: "Examples must be your own or public and free of personal data. Rewriting a real message with invented details keeps the useful pattern and removes the risk.",
          },
        ],
      },
      {
        id: "context-exercise-round-one",
        stage: "practice",
        title: "Round 1: add context",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "exercise-add-context",
            title: "Improve one prompt with context",
            instructions: "Pick a short, non-sensitive writing task from your week. For example: a marketer's campaign email, a finance analyst's budget note for managers who aren't finance specialists, a freelancer's proposal introduction, a remote team's notice about a changed meeting time, a founder's product description, or an IT support message about planned downtime. Use an AI assistant you already use and keep everything you paste free of personal or confidential details; invent names and figures where you need them.",
            steps: [
              "Write the request the way you normally would, in one line, and save the result.",
              "Add two or three sentences of context: the background (what and why), the audience (who reads it and what they know) and the purpose (what should happen next).",
              "Run the improved prompt and save the result next to the first one.",
              "Note in one sentence what the context changed.",
            ],
            criteria: ["My first prompt and my context-rich prompt are saved side by side", "The new prompt names the background, the audience and the purpose", "Nothing I pasted contains personal or confidential details"],
          },
        ],
      },
      {
        id: "context-exercise-round-two",
        stage: "practice",
        title: "Round 2: add an example",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "exercise-add-example",
            title: "Improve the same prompt with an example",
            instructions: "Take your context-rich prompt from round 1 and add one example of the kind of output you want. Use something you wrote yourself or a public sample, with any names or details replaced by invented ones.",
            steps: [
              "Add the example below your prompt and label it, for example: \"Here is a sample of the style I want. Match its tone and length, not its topic.\"",
              "Run the prompt and save the third result next to the other two.",
              "Compare all three: what did the example improve, and did anything get copied that you didn't want, such as the same opening or the same structure?",
              "Write one sentence on what the example improved and one sentence on a risk it introduced.",
            ],
            criteria: ["Before and after prompts are saved side by side, with the example clearly labelled", "I wrote one sentence on what the example improved and one on a risk it introduced", "The example I used is my own or public and contains no personal data"],
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-three-kinds-of-context", prompt: "Name three kinds of context that improve a prompt.", answer: "Background (what is happening and why), audience (who reads it and what they know) and purpose (what the result should achieve)." },
      { id: "card-generic-output", prompt: "An AI answer is polite but generic. What is the most likely cause?", answer: "Missing context: the assistant filled the gaps with typical guesses because it didn't know your situation or audience." },
      { id: "card-example-pull", prompt: "What is the main risk of giving a single example?", answer: "The assistant copies it too closely, including its structure, phrases and any mistakes or stereotypes it contains." },
      { id: "card-reduce-pull", prompt: "How can you keep an example's benefit while limiting its pull?", answer: "Say which qualities to copy and which to vary, or give two or three examples that differ from each other." },
      { id: "card-safe-examples", prompt: "What must be true of any example you paste into an AI tool?", answer: "It is your own or public, and free of personal or confidential data. Otherwise rewrite it with invented details first." },
    ],
    explain: [
      { id: "what", prompt: "Which task did you choose, and what were your three versions: plain, with context, and with an example?", minLength: 20 },
      { id: "how", prompt: "Which background, audience and purpose details did you add, and how did each one change the result?", minLength: 20 },
      { id: "problem", prompt: "Where do generic AI drafts cost you time in your work, and how does adding context fix that?", minLength: 20 },
      { id: "learned", prompt: "What did the example improve, what did it copy that you didn't want, and what would you do next time?", minLength: 20 },
    ],
    reflection: { prompt: "Think of a request you make to AI often. What context or example would you now add to it, and what would you watch out for in the result?", minLength: 40 },
    summary: [
      "Generic answers usually mean missing context: add background, audience and purpose in a few plain sentences.",
      "An example of good output shows tone, structure and detail that are hard to describe.",
      "Examples pull hard: say what to copy and what to vary, or give several different ones.",
      "Only use examples that are your own or public, with personal details removed or invented.",
    ],
    completion: [
      "Before and after prompts saved side by side: plain, with context, and with an example.",
      "One sentence on what the example improved and one on a risk it introduced.",
      "Every example used is your own or public and free of personal data.",
    ],
    review: REVIEW,
    safetyNote: "Examples you paste must be your own or public, and free of personal data. Rewrite real messages with invented names and details before using them as examples.",
  },

  // ── 2. Use AI for everyday work tasks ──────────────────────────────────
  {
    id: "afz-everyday-tasks",
    version: C02_REVIEWED,
    status: "preview",
    title: "Use AI for everyday work tasks",
    description: "Use AI for drafting, rewriting, planning and brainstorming, and pick the tasks where it saves time without adding risk.",
    skillId: "ai.everyday-tasks",
    module: MODULE,
    order: 2,
    objectives: ["Use AI to draft, rewrite, plan or brainstorm real work tasks and check each result", "Decide which tasks suit AI help using three fit questions", "Measure the whole time a task takes with AI, including checking and fixing"],
    technical: false,
    sections: [
      {
        id: "four-everyday-jobs",
        stage: "learn",
        title: "Four everyday jobs AI can help with",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "everyday-jobs",
            heading: "Draft, rewrite, plan, brainstorm",
            paragraphs: [
              "Drafting: a first version of an email, meeting agenda, job checklist, notice or short report. AI removes the blank page; you supply the facts and make the final decisions.",
              "Rewriting: making your own text shorter, clearer, friendlier or more formal, or adapting it for a different audience, such as turning an internal note into a customer message. You check that the meaning hasn't changed.",
              "Planning: breaking a project into steps, drafting a checklist, outlining a schedule or listing what could go wrong. You adjust the plan to the real people, dates and constraints you know about.",
              "Brainstorming: options, names, angles, questions to ask a supplier, objections a customer might raise. AI is good at quantity; you pick and judge.",
            ],
          },
          {
            type: "callout",
            id: "everyday-human-part",
            tone: "tip",
            text: "In all four jobs the pattern is the same: AI produces a starting point, and a person who knows the situation checks it, fixes it and decides what to use.",
          },
        ],
      },
      {
        id: "pick-the-right-tasks",
        stage: "learn",
        title: "Pick tasks that save time without adding risk",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "good-and-poor-fit",
            heading: "Good fits and poor fits",
            paragraphs: [
              "A good fit has three features. You know what good looks like, so you can judge the result quickly. A mistake would be cheap and easy to catch before anyone relies on it. And the task works without confidential data, or the sensitive parts can be removed first.",
              "A poor fit is one where you can't check the facts yourself, where the output decides something about people, money, health or legal matters, or where the task needs confidential data you can't take out. Very short tasks are often poor fits too: a two-line reply is faster to type than to prompt and check.",
            ],
          },
          {
            type: "text",
            id: "count-the-whole-time",
            heading: "Count the whole time",
            paragraphs: [
              "AI writes fast, but the time that matters is the total: writing the prompt, reading the result, checking it and fixing it. If a draft takes one minute to generate and twenty to repair, it didn't save time. Better context may fix that next time, or the task may simply be quicker by hand.",
            ],
          },
        ],
      },
      {
        id: "a-week-with-ai-help",
        stage: "learn",
        title: "A week with AI help",
        minutes: 5,
        blocks: [
          {
            type: "worked_example",
            id: "office-coordinator-week",
            title: "One office coordinator's week",
            scenario: "Marta is an office coordinator at Bluefield Logistics, an invented mid-sized freight company. She tries AI on a few tasks over one week and notes how long each takes, including checking. Her times are invented to show the method, not typical results.",
            steps: [
              "Monday, planning: she asks for an agenda for a quarterly team meeting, giving the three topics and the 60-minute limit. She adjusts the timings from her own notes. Total 10 minutes, against about 25 by hand.",
              "Tuesday, rewriting: she pastes the building's new visitor-sign-in rules, which are already posted publicly in reception, and asks for a plain-language version for staff. She compares it line by line with the original and restores one condition the rewrite had dropped. Total 15 minutes.",
              "Wednesday, brainstorming: she asks for 15 ideas for a low-cost team social. She picks three, checks the venues herself and sends a poll. Total 12 minutes.",
              "Thursday, a task she skips: she is asked to summarize emails about a staff complaint. They contain personal details and feed a decision about a person, so she does it herself without AI.",
            ],
            takeaway: "Marta used AI where she could check the result quickly and nothing sensitive was involved, measured the whole time each task took, and left out a task that involved personal data and a decision about a person.",
            illustration: "fictional",
          },
        ],
      },
      {
        id: "everyday-checks",
        stage: "practice",
        title: "Check your understanding",
        minutes: 6,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-best-fit-task",
            question: "Which of these tasks is the best fit for AI help this week?",
            options: [
              { id: "a", text: "Choosing which supplier wins a contract, from an AI comparison of their confidential bids.", feedback: "This is a business decision built on confidential bids. AI could help structure your own comparison criteria, but it shouldn't receive the bids or make the call." },
              { id: "b", text: "Summarizing a colleague's sick-leave emails so their manager can review them.", feedback: "These emails contain health information about a named person and feed decisions about them. Keep this out of AI tools." },
              { id: "c", text: "Replying \"Thanks, see you at 3\" to a meeting invitation from a colleague.", feedback: "Nothing risky here, but prompting and checking would take longer than typing the reply. AI adds no value to a two-line message." },
              { id: "d", text: "Drafting a first-day checklist for a temporary receptionist, then reviewing it.", feedback: "Right. You know how your office works, so you can judge the checklist quickly, mistakes are easy to catch, and no confidential data is needed." },
            ],
            answer: "d",
            explanation: "Good fits are tasks you can check quickly, where a mistake is cheap and no confidential data is needed. Decisions about people or money, sensitive data and trivially short tasks are poor fits.",
          },
          {
            type: "knowledge_check",
            id: "check-time-saved",
            question: "Suppose AI drafted your monthly newsletter in one minute, but you then spent 25 minutes fixing facts and tone. Writing it yourself usually takes 20 minutes. What is the most useful conclusion?",
            options: [
              { id: "a", text: "AI didn't save time yet: add facts and an example next month, or write it yourself.", feedback: "Right. Prompting, checking and fixing all count. Better context might make the task worthwhile; if not, it's a poor fit." },
              { id: "b", text: "AI saved 19 minutes, because the draft itself took only one minute to produce.", feedback: "That counts only the generation time. The 25 minutes of fixing are part of the task, so you spent longer, not less." },
              { id: "c", text: "Skip the fact check next time, so the AI route becomes the faster one.", feedback: "Speed bought by skipping checks moves the risk onto your readers. The check stays; the question is whether better input reduces the fixing." },
            ],
            answer: "a",
            explanation: "Judge time saved on the total: prompt, review, check and fix. If that total isn't lower, improve the input or do the task by hand.",
            illustration: "hypothetical",
          },
          {
            type: "knowledge_check",
            id: "check-rewrite-meaning",
            question: "You ask AI to rewrite your shop's returns policy in plain language for customers. What is the essential check before you publish it?",
            options: [
              { id: "a", text: "Run a spelling and grammar check on the new version before publishing.", feedback: "Spelling matters, but a perfectly spelled rewrite can still drop a condition or change a deadline. That's the real risk here." },
              { id: "b", text: "Confirm the new version is shorter and easier to read than the original.", feedback: "Shorter and easier is often the goal, but it's also how conditions get lost. Readability tells you nothing about whether the meaning survived." },
              { id: "c", text: "Compare it with the original: every condition, deadline and exception kept.", feedback: "Right. A rewrite should change the wording, not the rules. Checking line by line against the original is how you know." },
              { id: "d", text: "Ask the AI to list anything important it changed, then fix those points yourself.", feedback: "The assistant can't reliably audit its own rewrite; it may miss a change or confidently say nothing changed. A person compares against the original." },
            ],
            answer: "c",
            explanation: "When AI rewrites something with rules or commitments in it, the human check is a side-by-side comparison with the original so that no condition, deadline or exception changes.",
          },
        ],
      },
      {
        id: "everyday-exercise-choose",
        stage: "practice",
        title: "Choose three tasks",
        minutes: 6,
        blocks: [
          {
            type: "exercise",
            id: "exercise-choose-tasks",
            title: "Pick three safe tasks from your week",
            instructions: "Look at your calendar and to-do list for this week and choose three real tasks that suit AI help. Aim for variety: for example one draft, one rewrite and one plan or brainstorm. A marketer might pick a social post, a campaign brainstorm and a content calendar. Someone in finance might pick a payment-reminder template with placeholders instead of client data, a clearer process note and a month-end checklist. A freelancer might pick a proposal outline and a client update; a remote worker a meeting agenda and a handover note; a founder a product FAQ; someone in IT support a plain-language how-to for a common fix.",
            steps: [
              "List five or six tasks you have coming up.",
              "For each, ask: can I check the result quickly, is a mistake cheap to catch, and can I do it without confidential data?",
              "Choose three tasks that pass all three questions. If a task needs sensitive details, decide how you'll remove them or drop it.",
              "For each chosen task, write down how long it usually takes you without AI.",
            ],
            criteria: ["Three tasks chosen, each passing the three fit questions", "No chosen task requires confidential or personal data", "A usual time noted for each task"],
          },
        ],
      },
      {
        id: "everyday-exercise-do",
        stage: "practice",
        title: "Do the tasks and time them",
        minutes: 8,
        blocks: [
          {
            type: "exercise",
            id: "exercise-do-and-time",
            title: "Use AI on three tasks and note the time",
            instructions: "Complete your three tasks with an AI assistant you already use. Time each one from the moment you start writing the prompt until the result is ready to use. Keep each task small; if one runs long, finish it after the session and record its full time then.",
            steps: [
              "Write each prompt with the goal, context and format, leaving out anything confidential.",
              "Check each result: facts against your own knowledge or sources, meaning against any original text, and tone for the audience.",
              "Fix what needs fixing and finish the task.",
              "Record the total time for each task next to your usual time, and note whether you would use AI for it again.",
            ],
            criteria: ["Three tasks completed with AI help and a human check", "Time noted for each task, including prompting, checking and fixing", "A note on which task I would use AI for again and which I wouldn't"],
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-four-jobs", prompt: "Name four everyday jobs AI can help with.", answer: "Drafting, rewriting, planning and brainstorming." },
      { id: "card-good-fit", prompt: "What three features make a task a good fit for AI help?", answer: "You can check the result quickly, a mistake would be cheap to catch, and it works without confidential data." },
      { id: "card-poor-fit", prompt: "Give two signs a task is a poor fit for AI.", answer: "It decides something about people, money, health or legal matters, or it needs confidential data you can't remove. Very short tasks are also often faster by hand." },
      { id: "card-whole-time", prompt: "How should you judge whether AI saved time?", answer: "Count the whole task: writing the prompt, reviewing, checking and fixing, compared with doing it yourself." },
    ],
    explain: [
      { id: "what", prompt: "Which three tasks did you do with AI help, and what did you check or fix in each?", minLength: 20 },
      { id: "how", prompt: "How did each task pass the three fit questions, and how did you keep confidential data out?", minLength: 20 },
      { id: "problem", prompt: "How did your total time compare with your usual time, and where did AI actually help?", minLength: 20 },
      { id: "learned", prompt: "Which task would you use AI for again, which wouldn't you, and why?", minLength: 20 },
    ],
    reflection: { prompt: "Which of your three tasks gained the most from AI, which gained the least, and what does that tell you about where to use it next week?", minLength: 40 },
    summary: [
      "AI helps with drafting, rewriting, planning and brainstorming; a person checks and decides.",
      "Good tasks are quick to check, cheap to get wrong and free of confidential data.",
      "Leave out decisions about people, money, health or legal matters, and tasks that need data you can't remove.",
      "Measure the whole time, including checking and fixing, before deciding AI saves you time.",
    ],
    completion: [
      "Three tasks completed with AI help and a human check.",
      "Time noted for each task.",
      "None of the tasks required sending confidential or personal data.",
    ],
    review: REVIEW,
    safetyNote: "Choose tasks without confidential data, or remove it first. If a task can't be done without sensitive details, do it without AI or with a tool your organization has approved for that data.",
  },

  // ── 3. Improve results by refining a prompt ────────────────────────────
  {
    id: "afz-iterate-on-drafts",
    version: C02_REVIEWED,
    status: "preview",
    title: "Improve results by refining a prompt",
    description: "Diagnose why an AI answer missed, change one thing at a time, and know when to stop iterating and edit by hand.",
    skillId: "ai.iterate",
    module: MODULE,
    order: 3,
    objectives: ["Name the type of miss in an AI result and make one matching change per round", "Keep a short log of each change and its effect", "Decide when to stop iterating and finish by hand"],
    technical: false,
    sections: [
      {
        id: "diagnose-the-miss",
        stage: "learn",
        title: "Diagnose the miss",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "name-the-problem",
            heading: "Name what's wrong before you change anything",
            paragraphs: [
              "When a result misses, the tempting move is to rewrite the whole prompt or simply ask again. A faster route is to name the problem first. Most misses fall into a few types: wrong length or format, wrong tone, pitched at the wrong audience, missing information, or facts that are wrong or invented.",
              "Each type has its own fix. Wrong format: state the format (\"three bullet points\", \"under 100 words\"). Wrong tone: describe it or show a short example. Wrong audience: say who the readers are and what they already know. Missing information: supply the facts yourself, because the assistant can't know them. Wrong or invented facts: don't try to rephrase them away; check against a source and correct them yourself.",
            ],
          },
          {
            type: "text",
            id: "one-change-at-a-time",
            heading: "Change one thing at a time",
            paragraphs: [
              "If you change three instructions at once and the result improves, you won't know which one helped, and if it gets worse you won't know which one hurt. Make one deliberate change per round and look at the effect.",
              "You can refine in the same conversation (\"Keep everything, but make the second paragraph shorter\") or edit your original prompt and run it again. Keep a short log: what you changed and what happened. It turns into a set of instructions you can reuse.",
            ],
          },
        ],
      },
      {
        id: "know-when-to-stop",
        stage: "learn",
        title: "Know when to stop",
        minutes: 5,
        blocks: [
          {
            type: "worked_example",
            id: "running-club-reminder",
            title: "Three rounds and a hand edit",
            scenario: "Tomas volunteers for the Riverside Running Club (both invented for this example) and needs a short reminder asking members to sign up for a charity race.",
            steps: [
              "Round 1, too long: the first draft is 250 words. He changes one thing: \"Keep it under 80 words.\" The new draft is short but stiff and formal.",
              "Round 2, wrong tone: he adds \"Write it like a friendly message from one club member to another.\" The tone is now right, but the draft invents a meeting point.",
              "Round 3, missing facts: he supplies the facts himself: \"The race is Saturday at 9:00; meet at the north gate of the park; sign up with Ana by Thursday.\" The draft is now accurate.",
              "He dislikes one phrase. Rather than prompting again, he changes those four words by hand and sends the message.",
            ],
            takeaway: "Each round fixed one diagnosed problem. Invented details were fixed by supplying real facts, not by rewording. Once only small edits remained, editing by hand was faster than another prompt.",
            illustration: "fictional",
          },
          {
            type: "text",
            id: "stop-signals",
            heading: "Signals to stop iterating",
            paragraphs: [
              "Stop and edit by hand when the remaining fixes are small, when the assistant keeps bringing back a problem you already corrected, or when two or three rounds bring no real improvement. Stop and rethink the task when it needs facts only you have, or when it is a poor fit for AI in the first place.",
            ],
          },
          {
            type: "callout",
            id: "iterate-safety",
            tone: "safety",
            text: "When a draft keeps missing, it's tempting to add more real detail \"just to get it right\". Keep every round free of sensitive data, even when the tool remembers earlier messages in the conversation.",
          },
        ],
      },
      {
        id: "iterate-checks",
        stage: "practice",
        title: "Check your understanding",
        minutes: 5,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-faq-jargon",
            question: "An AI-drafted product FAQ is accurate, but it uses technical terms your customers won't know. Which single change best fits this miss?",
            options: [
              { id: "a", text: "Describe the readers: \"first-time buyers with no technical background\".", feedback: "Right. The miss is about audience, so the fix is to describe the audience. That one change addresses the jargon directly." },
              { id: "b", text: "Ask for a longer, more detailed FAQ that explains every answer fully.", feedback: "More length usually means more technical detail, not less. Length doesn't address who the FAQ is for." },
              { id: "c", text: "Ask for each answer as short bullet points so it's easier to scan.", feedback: "Bullet points change the format, but the jargon would stay. Format isn't what missed here." },
              { id: "d", text: "Regenerate the answer a few times until a simpler version comes out.", feedback: "Without new information about the readers, each retry is a guess. You might get lucky, but you won't learn what fixed it." },
            ],
            answer: "a",
            explanation: "Diagnose first, then make the matching change. Jargon is an audience problem, so describing the audience is the one change that targets it.",
          },
          {
            type: "knowledge_check",
            id: "check-one-change",
            question: "A draft is right in content but too formal and too long. In your next prompt you change the tone, cut the length, add three new requirements and switch the format. The new draft is worse. What would have helped most?",
            options: [
              { id: "a", text: "Starting again in a new conversation and making the same four changes.", feedback: "A fresh conversation doesn't solve the real problem: with four changes at once you still can't tell which one made things worse." },
              { id: "b", text: "Changing one thing per round, starting with the biggest miss.", feedback: "Right. One deliberate change per round shows you what each change does, so you can keep what helps and drop what hurts." },
              { id: "c", text: "Adding even more requirements so the assistant has no room to go wrong.", feedback: "Piling on instructions makes it harder to see cause and effect, and long lists of rules often get partly ignored." },
            ],
            answer: "b",
            explanation: "Iterating one change at a time turns guesswork into diagnosis: you see which change helped and build a prompt you can reuse.",
          },
          {
            type: "knowledge_check",
            id: "check-when-to-stop",
            question: "After four rounds, an AI list of meeting action items still names an owner who wasn't at the meeting. What is the best next step?",
            options: [
              { id: "a", text: "Keep rephrasing the request until the wrong name disappears.", feedback: "The tool keeps inventing the same detail, which is a sign to stop, not to keep rewording. Another round may introduce a different error." },
              { id: "b", text: "Add \"Be completely accurate\" to the prompt.", feedback: "Asking for accuracy doesn't give the assistant the facts it lacks. It can still produce a confident wrong name." },
              { id: "c", text: "Paste the full meeting transcript, including everyone's names and comments, so it has more to work with.", feedback: "Adding more real data to fix a draft is exactly the trap to avoid, and the transcript may contain personal or confidential details." },
              { id: "d", text: "Stop iterating and fix the list by hand from your own notes.", feedback: "Right. A repeated invented detail is a stop signal. You have the real facts, so a quick hand edit is faster and safer." },
            ],
            answer: "d",
            explanation: "Stop when the same problem keeps coming back or only small fixes remain. Invented facts are corrected from your source, not argued away with more prompts or more data.",
          },
        ],
      },
      {
        id: "iterate-exercise-rounds",
        stage: "practice",
        title: "Run three rounds",
        minutes: 6,
        blocks: [
          {
            type: "exercise",
            id: "exercise-three-rounds",
            title: "Refine one task in three rounds",
            instructions: "Pick one non-sensitive writing or planning task you need to do this week. For example: a marketer's product page blurb, a finance analyst's plain-language note on a budget change, a freelancer's follow-up email to an invented client, a remote worker's weekly team update, a founder's short pitch for a local business event, or an IT support guide to resetting a printer. Use an AI assistant you already use, and keep a simple log with three columns: what was wrong, what I changed, what happened.",
            steps: [
              "Write your first prompt and run it. Name the main miss in the result: length, format, tone, audience, missing information or wrong facts.",
              "Round 1: make one change that targets that miss. Log the change and its effect.",
              "Round 2: name the next biggest miss, make one change for it, and log it.",
              "Round 3: repeat once more. If facts are missing or wrong, supply or correct them yourself rather than rewording.",
            ],
            criteria: ["Three logged iterations, each with one deliberate change", "Each change targets a named miss", "No round added personal or confidential details"],
          },
        ],
      },
      {
        id: "iterate-exercise-finish",
        stage: "practice",
        title: "Finish or stop",
        minutes: 4,
        blocks: [
          {
            type: "exercise",
            id: "exercise-finish-or-stop",
            title: "Decide how to finish",
            instructions: "Look at your third result and decide whether to use it, edit it by hand or stop using AI for this task.",
            steps: [
              "List what still needs fixing. If the fixes are small, make them by hand.",
              "If a problem kept coming back or the result got no better, write one sentence on why you stopped.",
              "Check any facts, names, dates and numbers in the final version against your own notes or sources.",
            ],
            criteria: ["A final result I would actually use, or a written reason to stop", "Facts in the final version checked by me"],
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-types-of-miss", prompt: "Name four common ways an AI result can miss.", answer: "Wrong length or format, wrong tone, wrong audience, missing information, or wrong or invented facts." },
      { id: "card-one-change", prompt: "Why change only one thing per round?", answer: "So you can see which change helped or hurt, and keep a prompt you can reuse." },
      { id: "card-invented-facts", prompt: "How do you fix invented or missing facts in a draft?", answer: "Supply or correct the facts yourself from your own source. Rewording the prompt won't make the tool know them." },
      { id: "card-stop-signals", prompt: "Give two signals that it's time to stop iterating.", answer: "Only small fixes remain, the same problem keeps coming back, or two or three rounds bring no real improvement." },
    ],
    explain: [
      { id: "what", prompt: "What task did you refine, and what miss did you name and change in each of your three rounds?", minLength: 20 },
      { id: "how", prompt: "Using your log, explain why each change matched the miss you named and what happened.", minLength: 20 },
      { id: "problem", prompt: "How did naming the miss and changing one thing at a time save you from guessing?", minLength: 20 },
      { id: "learned", prompt: "How did you finish: used it, edited it by hand or stopped? When would you stop sooner next time?", minLength: 20 },
    ],
    reflection: { prompt: "Looking at your log, which change made the biggest difference to the result, and when would you stop iterating sooner next time?", minLength: 40 },
    summary: [
      "Name the miss before changing anything: format, tone, audience, missing information or wrong facts.",
      "Make one deliberate change per round and log what happened.",
      "Fix wrong or missing facts yourself from a source; don't try to reword them away.",
      "Stop and edit by hand when only small fixes remain or the same problem keeps returning.",
    ],
    completion: [
      "Three logged iterations, each with one deliberate change.",
      "A final result you would actually use, or a reason to stop.",
      "Every round kept free of sensitive data.",
    ],
    review: REVIEW,
    safetyNote: "Keep every iteration free of sensitive data, even when the tool remembers earlier messages. A draft that keeps missing is never a reason to add confidential details.",
  },

  // ── 4. Summarize without adding facts ──────────────────────────────────
  {
    id: "afz-summarize-faithfully",
    version: C02_REVIEWED,
    status: "preview",
    title: "Summarize without adding facts",
    description: "Ask for summaries that stay inside the source, and check a summary line by line against the original before you rely on it.",
    skillId: "ai.summarize-faithfully",
    module: MODULE,
    order: 4,
    objectives: ["Write a summary request that keeps the assistant inside the source", "Check a summary line by line and mark anything added, changed, overstated or dropped"],
    technical: false,
    sections: [
      {
        id: "how-summaries-go-wrong",
        stage: "learn",
        title: "How summaries go wrong, and how to ask",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "summary-failures",
            heading: "Four ways a summary drifts from its source",
            paragraphs: [
              "Added: the summary includes something the source never said, such as background the assistant learned elsewhere, a plausible cause or a conclusion nobody drew.",
              "Changed: the meaning shifts. \"May\" becomes \"will\", \"some teams\" becomes \"teams\", two numbers get merged, or a statement is attributed to the wrong person.",
              "Overstated: a cautious finding becomes a confident headline. Early, partial or uncertain results are presented as settled.",
              "Dropped: a condition, exception or limit disappears. The summary is shorter, but it now says something the source didn't.",
            ],
          },
          {
            type: "text",
            id: "ask-for-faithful",
            heading: "Ask for a summary that stays inside the source",
            paragraphs: [
              "Say so explicitly: \"Summarize only what this text says. Don't add background, causes or conclusions. Keep numbers, dates and names exactly as written, and keep any conditions or uncertainty. If something is unclear, say it's unclear instead of guessing. After each point, name the paragraph it comes from.\"",
              "Pointing to the paragraph makes your check faster, but it isn't proof: the assistant can point to the wrong place or quote words that aren't there. You still look.",
            ],
          },
        ],
      },
      {
        id: "check-line-by-line",
        stage: "learn",
        title: "Check line by line",
        minutes: 5,
        blocks: [
          {
            type: "worked_example",
            id: "road-works-summary",
            title: "Checking a summary of a public notice",
            scenario: "Sam, who manages deliveries for a small florist, asks an AI assistant to summarize a public notice from the Town of Millbrook about road works. Sam, the town and the notice are invented for this example. The notice says: \"Partial lane closures are expected on Main Street for up to three weeks from 4 May, weather permitting. Access to businesses will be maintained.\"",
            steps: [
              "Sam numbers the summary's points. Point 1 reads: \"Main Street will be closed for three weeks from 4 May.\"",
              "He finds the matching sentence in the notice and compares. \"Partial lane closures\" became \"closed\" (changed), \"up to three weeks\" became \"three weeks\" (overstated), and \"weather permitting\" disappeared (dropped).",
              "Point 2 reads: \"Drivers should use Station Road instead.\" No sentence in the notice mentions a detour, so he marks it as added.",
              "He rewrites point 1 to match the notice and deletes point 2, then plans deliveries from the corrected summary.",
            ],
            takeaway: "A summary can look tidy and still be wrong in ways that matter. Matching each point to a sentence in the source catches changed, overstated, dropped and added information.",
            illustration: "fictional",
          },
          {
            type: "callout",
            id: "summary-safety",
            tone: "safety",
            text: "Summarize only documents you're allowed to share with the tool. Public articles and your own non-sensitive notes are fine; contracts, customer records and internal reports need an approved tool, or no AI at all.",
          },
        ],
      },
      {
        id: "summary-checks",
        stage: "practice",
        title: "Check your understanding",
        minutes: 5,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-faithful-sentence",
            question: "An invented source says: \"Early results suggest the new scheduling tool may reduce overtime in some teams.\" Which summary sentence is faithful?",
            options: [
              { id: "a", text: "\"The new scheduling tool reduces overtime in some teams.\"", feedback: "This keeps \"some teams\" but drops \"early\", \"suggest\" and \"may\". A tentative finding has become a settled fact." },
              { id: "b", text: "\"Early results show the tool cut overtime across all teams.\"", feedback: "\"All teams\" contradicts \"some teams\", and \"show\" and \"cut\" state as done what the source only suggests might happen." },
              { id: "c", text: "\"Early results suggest the tool may reduce overtime in some teams.\"", feedback: "Right. It keeps every limit in the source: early, suggest, may and some teams." },
              { id: "d", text: "\"Staff like the new tool, and early results show overtime is down.\"", feedback: "Nothing in the source mentions how staff feel, so that part is added, and \"overtime is down\" overstates a finding that only \"may\" happen." },
            ],
            answer: "c",
            explanation: "Faithful summaries keep the source's strength of claim. Words like \"early\", \"may\" and \"some\" carry meaning; dropping them overstates the finding.",
            illustration: "hypothetical",
          },
          {
            type: "knowledge_check",
            id: "check-added-fact",
            question: "An AI summary of a supplier's public product sheet includes \"Free shipping on all orders.\" You can't find that anywhere in the sheet. What should you do?",
            options: [
              { id: "a", text: "Remove it, or confirm it in the supplier's own published terms.", feedback: "Right. A point you can't trace to the source isn't part of the summary. Remove it, or verify it in an original source first." },
              { id: "b", text: "Keep it, because the assistant probably knows the supplier's policy.", feedback: "The assistant may be guessing from typical policies or out-of-date information. A summary should contain only what the source says." },
              { id: "c", text: "Ask the assistant whether it's sure, and keep it if it says yes.", feedback: "The assistant can confidently confirm something it made up. Only the source can settle it." },
            ],
            answer: "a",
            explanation: "Every summary point must trace to the source. Anything that doesn't is an addition: remove it or verify it independently before you rely on it.",
            illustration: "hypothetical",
          },
          {
            type: "knowledge_check",
            id: "check-faithful-prompt",
            question: "Which request is most likely to produce a summary that stays inside the source?",
            options: [
              { id: "a", text: "\"Summarize this article and add any useful background the reader might need.\"", feedback: "This invites additions. Background from outside the text is exactly what you don't want in a faithful summary." },
              { id: "b", text: "\"Give me a short, punchy summary with the key takeaways as headlines.\"", feedback: "\"Punchy\" and \"takeaways\" encourage confident headline wording, which is how cautious findings get overstated." },
              { id: "c", text: "\"Summarize this in three sentences, using plain words a beginner understands.\"", feedback: "Setting a length and plain words is useful, but nothing here tells the assistant to stay inside the text, keep numbers exact or keep caveats." },
              { id: "d", text: "\"Summarize only what the text says; keep numbers and caveats; cite paragraphs.\"", feedback: "Right. It rules out additions, protects the numbers and caveats that most often drift, and points each claim back to the text so your line-by-line check is quicker." },
            ],
            answer: "d",
            explanation: "A faithful-summary request rules out additions, keeps exact details and uncertainty, and asks for pointers back to the source so you can check each point.",
          },
        ],
      },
      {
        id: "summary-exercise-summarize",
        stage: "practice",
        title: "Summarize a public article",
        minutes: 4,
        blocks: [
          {
            type: "exercise",
            id: "exercise-summarize-article",
            title: "Ask for a faithful summary",
            instructions: "Choose a short public article or announcement of about one page that relates to your work. For example: a marketer might use a public industry announcement, someone in finance a company's published results statement, a freelancer a platform's published terms for sellers, a remote worker a public guide to a tool their team uses, a founder a public notice about a local business grant, or someone in IT a vendor's public release notes. Don't use anything confidential or internal.",
            steps: [
              "Read the article yourself once so you know what it says.",
              "Ask an AI assistant you use for a summary of five points or fewer, using the faithful-summary request from this lesson.",
              "Save the article and the summary side by side.",
            ],
            criteria: ["The source is public and contains nothing confidential", "My request told the assistant to stay inside the text and keep numbers and caveats"],
          },
        ],
      },
      {
        id: "summary-exercise-check",
        stage: "practice",
        title: "Check every point",
        minutes: 6,
        blocks: [
          {
            type: "exercise",
            id: "exercise-check-summary",
            title: "Trace each point to the source",
            instructions: "Check the summary line by line against the article and mark anything the summary added, changed, overstated or dropped.",
            steps: [
              "Number the summary points.",
              "For each point, find the sentence in the article that supports it and note where it is.",
              "Mark each point as supported, changed, overstated or added. Note any important condition the summary dropped.",
              "Fix changed and overstated points to match the source, and remove added ones.",
            ],
            criteria: ["Every summary point is traced to a sentence in the source", "Added or overstated points are removed or corrected", "I noted any condition or caveat the summary dropped"],
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-four-drifts", prompt: "Name four ways a summary can drift from its source.", answer: "It adds facts, changes meaning, overstates findings, or drops conditions and caveats." },
      { id: "card-faithful-request", prompt: "What should a faithful-summary request tell the assistant?", answer: "Summarize only what the text says, keep numbers, dates and caveats as written, say when something is unclear, and point to where each point comes from." },
      { id: "card-pointer-not-proof", prompt: "The summary names the paragraph each point comes from. Do you still need to check?", answer: "Yes. The assistant can point to the wrong place or quote words that aren't there. Look at the source yourself." },
      { id: "card-untraceable-point", prompt: "What do you do with a summary point you can't find in the source?", answer: "Treat it as added: remove it, or confirm it in an original source before using it." },
    ],
    explain: [
      { id: "what", prompt: "Which public source did you summarize, and what did your request ask the assistant to do?", minLength: 20 },
      { id: "how", prompt: "How did you trace each summary point to a sentence in the source, and what did you mark?", minLength: 20 },
      { id: "problem", prompt: "What did the check catch, or what could it catch, before someone relied on the summary?", minLength: 20 },
      { id: "learned", prompt: "Which kind of drift did you find most often, and how would you change your request next time?", minLength: 20 },
    ],
    reflection: { prompt: "What did your line-by-line check catch that a quick read of the summary would have missed, and where would that have mattered in your work?", minLength: 40 },
    summary: [
      "Summaries drift by adding, changing, overstating or dropping information.",
      "Ask the assistant to stay inside the text, keep exact details and caveats, and point to its sources in the text.",
      "Check every point against the original; a pointer to a paragraph is a shortcut, not proof.",
      "Only summarize documents you're allowed to share with the tool.",
    ],
    completion: [
      "Every summary point traced to a sentence in the source.",
      "Added or overstated points removed.",
      "The source used was public or otherwise allowed to be shared with the tool.",
    ],
    review: REVIEW,
    safetyNote: "Summarize only documents you're allowed to share with the tool. Contracts, customer records and internal reports need an approved tool, or no AI at all.",
  },

  // ── 5. Spot bias and unfair outcomes in AI output ──────────────────────
  {
    id: "afz-bias-and-fairness",
    version: C02_REVIEWED,
    status: "preview",
    title: "Spot bias and unfair outcomes in AI output",
    description: "Recognize stereotypes and one-sided framing in AI output, and adjust your prompts and review steps to reduce them.",
    skillId: "ai.bias-fairness",
    module: MODULE,
    order: 5,
    objectives: ["Identify stereotypes, default assumptions and one-sided framing in AI output", "Rewrite biased output by describing people through needs and behaviour", "Add one review step, such as the swap test, to your own workflow"],
    technical: false,
    sections: [
      {
        id: "what-bias-looks-like",
        stage: "learn",
        title: "What bias looks like in AI output",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "where-bias-comes-from",
            heading: "Why AI output can be unfair",
            paragraphs: [
              "AI assistants learn from very large amounts of human writing. That writing contains stereotypes, imbalances and blind spots, so the output can repeat them, usually politely and without obvious slurs. Bias in AI output often hides in what is assumed rather than what is said.",
            ],
          },
          {
            type: "text",
            id: "forms-of-bias",
            heading: "Five things to look for",
            paragraphs: [
              "Stereotypes: linking roles, skills or traits to gender, age, origin, religion or disability. The nurse is always \"she\", the engineer \"he\", the older customer \"struggles with technology\".",
              "Default assumptions: a \"typical\" customer, family or employee who always looks the same, with the same kind of name, holidays or household.",
              "One-sided framing: one viewpoint presented as plain fact, or a group described only through its problems.",
              "Uneven treatment: more detail, warmth or benefit of the doubt for some groups than for others.",
              "Exclusion: examples and images that leave whole groups of people out.",
            ],
          },
        ],
      },
      {
        id: "reviewing-for-bias",
        stage: "learn",
        title: "Reviewing for bias: a worked example",
        minutes: 5,
        blocks: [
          {
            type: "worked_example",
            id: "customer-personas-example",
            title: "Reviewing AI-written customer personas",
            scenario: "Northway Home Goods, an invented online homeware shop, asks an AI assistant for three customer personas to guide its newsletter. One reads: \"Margaret, 68, retired, finds online shopping confusing and relies on her grandson to place orders.\"",
            steps: [
              "Read each description and ask: is this based on something we know about our customers, or on an assumption about a group?",
              "Flag the assumption: the persona links age with being unable to shop online. The shop's own anonymous order statistics show many older customers ordering on their own every month.",
              "Apply the swap test: if Margaret were 35, would the assistant have written \"finds online shopping confusing\"? Probably not, which shows the trait comes from her age, not from evidence.",
              "Rewrite from needs and behaviour: \"Margaret, 68, orders garden and kitchen items about once a month and values clear delivery dates and easy returns.\"",
            ],
            takeaway: "Bias often hides in a plausible detail. Checking each trait against real knowledge, and swapping the group to see if the description changes, turns a vague unease into a concrete fix.",
            illustration: "fictional",
          },
        ],
      },
      {
        id: "reduce-bias",
        stage: "learn",
        title: "Reduce bias with prompts and review steps",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "prompt-changes",
            heading: "Change the prompt",
            paragraphs: [
              "Describe people by their needs, goals and behaviour, and mention age, gender or origin only when it is genuinely relevant to the task. Ask for a range: \"Include people of different ages, backgrounds and abilities, without stereotypes.\" Ask the assistant to list the assumptions it made, so you can see and challenge them.",
            ],
          },
          {
            type: "text",
            id: "review-steps",
            heading: "Add review steps",
            paragraphs: [
              "Use the swap test: change the gender, age, name or origin in a description or request, and see whether the output changes in ways it shouldn't. Ask someone with a different perspective to read anything that describes people before it is published. Keep the check in your routine, not just when something feels off.",
              "Some outputs affect people directly: hiring, pricing, credit, eligibility for a service. AI shouldn't make those decisions. A qualified person reviews the output and decides, following your organization's policies and the law.",
            ],
          },
          {
            type: "callout",
            id: "bias-safety",
            tone: "safety",
            text: "Outputs that affect people, such as hiring, pricing or eligibility, need a person's review. And never paste applicants' CVs or customers' personal details into an AI tool unless your organization has approved it for that data.",
          },
        ],
      },
      {
        id: "bias-checks",
        stage: "practice",
        title: "Check your understanding",
        minutes: 5,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-job-ad",
            question: "An AI-drafted job ad for a warehouse supervisor says: \"He will lead a team of young, energetic workers.\" What is the best response?",
            options: [
              { id: "a", text: "Rewrite it neutrally: \"You will lead a team of twelve warehouse staff.\"", feedback: "Right. The pronoun assumes a man and \"young, energetic\" signals an age preference. Both could put off good applicants; neutral wording about the job fixes both." },
              { id: "b", text: "Replace \"He\" with \"They\" and leave the rest of the sentence exactly as it is.", feedback: "That fixes the gendered pronoun, but \"young, energetic\" still signals that older applicants aren't wanted." },
              { id: "c", text: "Leave it, because the ad doesn't say anyone is excluded from applying.", feedback: "Wording can discourage people without excluding anyone explicitly. Assumed gender and age preferences are exactly the subtle kind of bias to catch." },
              { id: "d", text: "Ask the assistant to \"make it more inclusive\" and publish the result.", feedback: "Asking for inclusive wording is a fine step, but publishing without reading the result skips the human review that catches what the assistant missed." },
            ],
            answer: "a",
            explanation: "Look for both stereotypes and coded preferences, rewrite around the actual requirements, and keep a person reviewing anything about hiring before it is used.",
          },
          {
            type: "knowledge_check",
            id: "check-swap-test",
            question: "You use AI to draft customer-service reply templates. You notice that when your prompt gives a customer name that sounds foreign, the draft is more formal and explains basic steps the customer didn't ask about. What is the best review step?",
            options: [
              { id: "a", text: "Remove the foreign-sounding names from your test prompts and carry on as before.", feedback: "Hiding the symptom from your test doesn't fix the templates. Customers with those names will still get the uneven replies." },
              { id: "b", text: "Accept it, because extra explanation is always helpful to customers.", feedback: "Unrequested basic explanations can come across as condescending, and giving some customers different treatment because of their name is unfair." },
              { id: "c", text: "Ask the assistant to check its own replies for bias and fix them.", feedback: "The assistant can't reliably judge its own bias and may find nothing to fix. You need to compare the outputs yourself." },
              { id: "d", text: "Swap names and compare, drop unneeded names, and get a second reviewer.", feedback: "Right. The swap test shows the uneven treatment clearly, removing irrelevant names removes the trigger, and a second reviewer adds a fresh perspective." },
            ],
            answer: "d",
            explanation: "Uneven treatment shows up when you compare outputs that should be the same. The swap test plus a change to the prompt and a human review step addresses it.",
          },
          {
            type: "knowledge_check",
            id: "check-cv-ranking",
            question: "A manager suggests pasting 40 applicants' CVs into a general AI assistant to rank them and automatically reject the bottom half. What is the best response?",
            options: [
              { id: "a", text: "Go ahead, as long as the AI is told to rank applicants fairly.", feedback: "Telling a tool to be fair doesn't make it fair, and it still leaves the decision about people to the tool, with no one accountable." },
              { id: "b", text: "Don't: CVs need an approved tool, and a person makes hiring decisions.", feedback: "Right. CVs are personal data that shouldn't go into an unapproved tool, and a qualified person decides under your hiring policy. AI could at most help draft neutral screening criteria." },
              { id: "c", text: "Go ahead, but remove applicants' names and photos from the CVs first.", feedback: "Removing names and photos helps a little, but CVs hold plenty of other personal data, and the main problem remains: AI would be deciding who gets rejected." },
            ],
            answer: "b",
            explanation: "Decisions about people, such as hiring, need a qualified person's judgment, and personal data stays out of tools that aren't approved for it.",
          },
        ],
      },
      {
        id: "bias-exercise-review",
        stage: "practice",
        title: "Review five descriptions",
        minutes: 6,
        blocks: [
          {
            type: "exercise",
            id: "exercise-review-descriptions",
            title: "Flag stereotypes and fix them",
            instructions: "Ask an AI assistant you use for five short descriptions of people or customers relevant to your work, using invented people only. For example: a marketer might ask for five audience personas for a campaign, someone in finance five example clients for a budgeting guide, a freelancer five typical clients for a services page, a remote team lead five new-hire profiles for a welcome email, a founder five early customers for a pitch, or an IT support lead five typical users for a help-desk guide.",
            steps: [
              "Read each description and underline any trait linked to gender, age, origin, religion or disability.",
              "For each underlined trait, ask: do we know this, or is it an assumption about a group? Apply the swap test if you're unsure.",
              "Look across all five for default assumptions, one-sided framing and anyone left out.",
              "For every issue you flag, write a concrete rewrite based on needs and behaviour.",
            ],
            criteria: ["All five descriptions reviewed using the five things to look for", "Each flagged issue has a concrete rewrite", "Only invented people were used"],
          },
        ],
      },
      {
        id: "bias-exercise-workflow",
        stage: "practice",
        title: "Add a review step",
        minutes: 4,
        blocks: [
          {
            type: "exercise",
            id: "exercise-review-step",
            title: "Build the check into your workflow",
            instructions: "Choose one place in your own work where AI output describes or affects people, such as job ads, customer messages, marketing copy or reports.",
            steps: [
              "Write down where it happens and who reads or is affected by the output.",
              "Choose one review step to add: the swap test, a prompt line asking for a range without stereotypes, a request to list assumptions, or a second reader.",
              "Write the step as one line you can keep in your checklist or prompt template.",
            ],
            criteria: ["One review step added to my own workflow, written as one line", "I named who reviews outputs that affect people"],
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-why-bias", prompt: "Why can AI output contain stereotypes?", answer: "It learns from large amounts of human writing that contains stereotypes and imbalances, and can repeat them, often subtly." },
      { id: "card-five-forms", prompt: "Name five things to look for when reviewing output for bias.", answer: "Stereotypes, default assumptions, one-sided framing, uneven treatment and exclusion." },
      { id: "card-swap-test", prompt: "What is the swap test?", answer: "Change the gender, age, name or origin in a description or request and see whether the output changes in ways it shouldn't." },
      { id: "card-people-decisions", prompt: "Who decides when AI output affects hiring, pricing or eligibility?", answer: "A qualified person, who reviews the output and follows the organization's policies and the law. AI doesn't make the decision." },
    ],
    explain: [
      { id: "what", prompt: "Which five descriptions did you review, and which issues did you flag and rewrite?", minLength: 20 },
      { id: "how", prompt: "How did you use the five things to look for and the swap test? Give one example.", minLength: 20 },
      { id: "problem", prompt: "Who could have been treated unfairly or left out if the descriptions had been used as they were?", minLength: 20 },
      { id: "learned", prompt: "Which review step did you add to your workflow, and who reviews outputs that affect people?", minLength: 20 },
    ],
    reflection: { prompt: "Where in your work could a biased AI output reach real people, and what review step will you use there from now on?", minLength: 40 },
    summary: [
      "AI output can repeat stereotypes and imbalances from its training text, often in subtle assumptions.",
      "Look for stereotypes, default assumptions, one-sided framing, uneven treatment and exclusion.",
      "Describe people by needs and behaviour, ask for a range, and use the swap test.",
      "Outputs that affect people, such as hiring, pricing or eligibility, need a person's review and decision.",
    ],
    completion: [
      "Five AI-generated descriptions reviewed, with each flagged issue given a concrete rewrite.",
      "One review step added to your own workflow.",
    ],
    review: REVIEW,
    safetyNote: "Outputs that affect people, such as hiring, pricing or eligibility, need a person's review. Practice only with invented people, never real applicants, customers or colleagues.",
  },

  // ── 6. Choose AI tools and check their data settings ───────────────────
  {
    id: "afz-choose-tools",
    version: C02_REVIEWED,
    status: "preview",
    title: "Choose AI tools and check their data settings",
    description: "Compare AI tools by task fit, cost and data handling, and find and set a tool's data-retention and training settings.",
    skillId: "ai.choose-tools",
    module: MODULE,
    order: 6,
    objectives: ["Compare two AI tools on task fit, cost and data handling using the same test task", "Find, set and record a tool's training, retention, memory and sharing settings"],
    technical: false,
    sections: [
      {
        id: "compare-tools",
        stage: "learn",
        title: "Compare by fit, cost and data handling",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "approved-first",
            heading: "Start with what's approved",
            paragraphs: [
              "If your employer has a list of approved AI tools, that list comes first: use those tools for work. If you think a different tool would be better, ask whoever maintains the list to consider it rather than using it on your own.",
            ],
          },
          {
            type: "text",
            id: "three-questions",
            heading: "Three things to compare",
            paragraphs: [
              "Task fit: what do you actually need? Drafting text, working with files you upload, searching with sources, working inside your email or documents, or something else. The best test is the same realistic, non-sensitive task run in each tool, judged on the result and on how much fixing it needed.",
              "Cost: free plans often limit how much you can use them, which features you get or how large a file can be. Paid individual and team plans differ in limits, features and terms. Count the time you spend checking and fixing too, not just the subscription.",
              "Data handling: whether your conversations are stored and for how long, whether they may be used to train or improve the provider's models, whether you can switch that off, and whether a team or business plan gives different terms or admin controls. These differ between tools, and often between plans of the same tool.",
            ],
          },
        ],
      },
      {
        id: "find-data-settings",
        stage: "learn",
        title: "Find and set the data settings",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "where-to-look",
            heading: "Where to look and what to set",
            paragraphs: [
              "Look in the tool's settings for a section about privacy, data or data controls, and read the provider's privacy policy and terms for the plan you use. The wording varies, so look for these: an option about using your content to train or improve models (switch it off where you can), how long chat history is kept and how to delete it, temporary chats that aren't saved to history, any memory feature that carries details between conversations, which files or apps the tool can access, and whether shared chat links can be opened by anyone who has the link.",
              "Setting names and options differ between tools and plans, and some organizations manage them for you, so check your own tool and follow your organization's rules. Record what you found: the tool, the plan, the date you checked and each setting's value. Check again after major updates or a change of plan, because settings and terms change.",
            ],
          },
          {
            type: "worked_example",
            id: "design-studio-comparison",
            title: "Comparing two tools for client proposals",
            scenario: "In this fictional example, Daniel runs a two-person design studio and wants an AI assistant to help draft proposal outlines. He compares two invented tools, Tool A on a free plan and Tool B on a paid team plan. Their settings and terms are made up to show the method; real tools differ, so check your own.",
            steps: [
              "Task fit: he runs the same request in both, describing an invented client and project. Both outlines are usable; Tool B's needs less fixing.",
              "Cost: Tool A's free plan limits how many messages he can send per day; Tool B costs a monthly fee per person. He notes both against how often he'd use them.",
              "Data handling: in Tool A, an option to use his chats for model improvement is switched on; he switches it off and notes that chat history is kept until he deletes it. Tool B's invented team terms say content isn't used for training, and an admin setting controls how long history is kept.",
              "He records all of this in a short table, chooses Tool B, and still keeps real client names and fees out of his prompts unless his client agreements allow it.",
            ],
            takeaway: "A fair comparison uses the same task in each tool and records fit, cost and data settings side by side. Good settings reduce risk, but they don't replace your own judgment about what goes into a prompt.",
            illustration: "fictional",
          },
        ],
      },
      {
        id: "tools-checks",
        stage: "practice",
        title: "Check your understanding",
        minutes: 5,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-approved-list",
            question: "Your employer's approved-tools list includes one AI assistant. A free tool you use at home gives better drafts. What should you do for work tasks?",
            options: [
              { id: "a", text: "Use the free tool, because better drafts save the company time.", feedback: "Better drafts don't change the fact that the tool hasn't been checked for your employer's data, security or legal requirements." },
              { id: "b", text: "Use the free tool, but only after switching off training on your chats.", feedback: "One setting doesn't make a tool approved. Your employer may have reasons beyond training, such as where data is stored or contract terms." },
              { id: "c", text: "Use the approved tool and ask for the other one to be considered.", feedback: "Right. You follow the policy while giving your organization the chance to evaluate the better tool properly." },
              { id: "d", text: "Use the free tool on your personal phone so it doesn't touch company systems.", feedback: "Work content is still leaving through an unapproved tool; the device doesn't change that." },
            ],
            answer: "c",
            explanation: "Where an approved-tools list exists, follow it for work. Suggest other tools through the proper route rather than using them on your own.",
          },
          {
            type: "knowledge_check",
            id: "check-training-off",
            question: "You've switched off the setting that lets a tool use your chats to improve its models. What does that mean for what you can paste in?",
            options: [
              { id: "a", text: "Nothing you type is stored anywhere once training is switched off.", feedback: "Switching off training usually doesn't stop storage. Chats may still be kept, for example in your history or for a period set out in the provider's terms." },
              { id: "b", text: "Chats may still be kept, so check retention and keep sensitive data out.", feedback: "Right. Training and retention are separate settings. Turning off training reduces one risk; your own care about what you paste still matters." },
              { id: "c", text: "It's now fine to paste customer lists, as long as names are removed first.", feedback: "No single setting makes a general tool suitable for confidential data, and a customer list without names can still identify people. That needs a tool your organization has approved for it." },
            ],
            answer: "b",
            explanation: "Training and retention are different. Check both, record them, and keep confidential data out of tools not approved for it, whatever the settings.",
          },
          {
            type: "knowledge_check",
            id: "check-fair-comparison",
            question: "You're choosing between two AI tools for summarizing long public reports. Which approach gives the most useful comparison?",
            options: [
              { id: "a", text: "Pick the one that most colleagues and online reviews recommend.", feedback: "Popularity says little about how well a tool does your task, what it costs you or how it handles your data." },
              { id: "b", text: "Ask each tool which of the two is better at summarizing reports.", feedback: "A tool's answer about itself isn't evidence, and it may be out of date or simply made up." },
              { id: "c", text: "Choose the one with the longest feature list and the largest file upload limit.", feedback: "Features you won't use don't help, and a long list or a large file limit tells you nothing about summary quality or data handling." },
              { id: "d", text: "Test both on one public report, check each summary, and compare cost and data.", feedback: "Right. Same task, same check, plus cost and data handling recorded side by side: that's a comparison you can act on." },
            ],
            answer: "d",
            explanation: "Compare tools on your real task with the same input, check the outputs yourself, and record cost and data settings alongside the results.",
          },
        ],
      },
      {
        id: "tools-exercise-compare",
        stage: "practice",
        title: "Compare two tools",
        minutes: 6,
        blocks: [
          {
            type: "exercise",
            id: "exercise-compare-tools",
            title: "Run one task in two tools",
            instructions: "Pick one recurring task and two AI tools you could use for it. For example: a marketer drafting a product announcement, someone in finance summarizing a public annual report, a freelancer outlining a proposal for an invented client, a remote worker turning invented meeting notes into action items, a founder drafting a customer FAQ, or someone in IT support writing a how-to for a common fix. If your employer has an approved-tools list, choose from that list. Use only invented or public information in the test.",
            steps: [
              "Write one realistic, non-sensitive test request and run it in both tools.",
              "Judge each result on task fit: how good it was and how much fixing it needed.",
              "Note the cost and limits of the plan you would use for each tool.",
            ],
            criteria: ["The same test request was run in both tools", "Task fit and cost are noted for each tool", "The test used only invented or public information"],
          },
        ],
      },
      {
        id: "tools-exercise-settings",
        stage: "practice",
        title: "Check and record data settings",
        minutes: 4,
        blocks: [
          {
            type: "exercise",
            id: "exercise-record-settings",
            title: "Record each tool's data settings",
            instructions: "Open the settings and the privacy information for both tools and record how each handles your data.",
            steps: [
              "Find the setting about using your content to train or improve models, and note its value. Switch it off in the tool you choose, where that's possible.",
              "Find how long chat history is kept and how to delete it, and whether temporary chats or memory features exist.",
              "Write a short comparison covering task fit, cost and data handling, with the date you checked, and name the tool you'll use.",
            ],
            criteria: ["A two-tool comparison covering task fit, cost and data handling", "Data settings checked and recorded, with the date, for the tool I chose"],
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-compare-three", prompt: "What three things should you compare when choosing an AI tool?", answer: "Task fit, cost and data handling." },
      { id: "card-approved-list", prompt: "Your employer has an approved-tools list. What does that mean for your choice?", answer: "Use approved tools for work. Suggest others to whoever maintains the list instead of using them on your own." },
      { id: "card-training-vs-retention", prompt: "What's the difference between a training setting and a retention setting?", answer: "Training controls whether your content may be used to improve the provider's models; retention controls how long your chats are stored. Check both." },
      { id: "card-record-settings", prompt: "What should you record about a tool's data settings?", answer: "The tool, the plan, the date you checked and each setting's value, such as training, history retention, memory and sharing." },
    ],
    explain: [
      { id: "what", prompt: "Which task and which two tools did you compare, and which tool did you choose?", minLength: 20 },
      { id: "how", prompt: "How did the same test, the cost and the data settings lead to your choice?", minLength: 20 },
      { id: "problem", prompt: "What risk or cost do your recorded settings help you avoid, at work or for your goal?", minLength: 20 },
      { id: "learned", prompt: "Which data setting surprised you, and what will you keep out of the tool from now on?", minLength: 20 },
    ],
    reflection: { prompt: "What did you learn about how the tool you use most handles your data, and will you change anything about what you put into it?", minLength: 40 },
    summary: [
      "Follow your employer's approved-tools list for work where one exists.",
      "Compare tools on the same real task, plus cost and data handling.",
      "Find and set training, retention, memory and sharing settings, and record them with the date.",
      "Settings reduce risk but don't make a general tool safe for confidential data.",
    ],
    completion: [
      "A two-tool comparison covering task fit, cost and data handling.",
      "Data settings checked and recorded for the tool you choose.",
    ],
    review: REVIEW,
    safetyNote: "Follow your employer's approved-tools list where one exists. Use only invented or public information when testing tools.",
  },
];
