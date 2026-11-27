import type { LessonContent } from "../model";

/**
 * AI From Zero, module 3: Make AI part of your work. Research with sources,
 * disclosure, a personal AI use policy and measuring value. The policy and
 * measure-value lessons prepare the learner for the AI From Zero capstone
 * (personal AI use policy and workflow). Status `preview` until reviewed.
 * Measure-value sets up a two-week log; the keep, change or stop decision on
 * it happens in the scheduled "Two-week AI value log" project
 * (`afz-value-log`), so everything in the lesson fits its session. People,
 * companies and figures in examples are invented and carry an
 * `illustration` label.
 */
const MODULE = { id: "afz-module-3", title: "AI From Zero, module 3: Make AI part of your work", trackIds: ["ai-from-zero", "ai-for-marketing"] };
/**
 * Lesson version. Earlier versions: 2026-12-21.1 (first draft) and 2026-12-27.2 (B6 content
 * review, docs 21a and 22a). All four lessons were revised in the Phase 02C content audit
 * (answer-length balance, role examples, lesson-specific Explain prompts).
 */
const C02_REVIEWED = "2026-12-28.1";
const REVIEW = { offsetsDays: [2, 7, 21, 60] };

export const afzModule3: LessonContent[] = [
  // ── 1. Research with sources ────────────────────────────────────────────
  {
    id: "afz-research-with-sources",
    version: C02_REVIEWED,
    status: "preview",
    title: "Research with AI and trace every source",
    description: "Use an AI assistant to plan research and find leads, then confirm each finding in an original source and keep a source log.",
    skillId: "ai.research-with-sources",
    module: MODULE,
    order: 1,
    objectives: ["Use an AI assistant to turn a work question into sub-questions and leads", "Confirm findings by reading them in original sources", "Record every lead in a source log with a status: confirmed, unconfirmed or contradicted"],
    technical: false,
    sections: [
      {
        id: "leads-not-evidence",
        stage: "learn",
        title: "AI gives you leads, not evidence",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "what-ai-is-good-for",
            heading: "Where AI helps in research",
            paragraphs: [
              "An AI assistant is good at the parts of research that come before the facts: turning a vague question into sharper sub-questions, suggesting search terms, listing the kinds of sources that would hold an answer, and pointing out angles you hadn't considered.",
              "It is not a reliable place for the facts themselves. Without a search step, it writes from patterns learned in training, which can be outdated or simply invented. Even with search turned on, the summary it writes can misstate what a page says.",
            ],
          },
          {
            type: "text",
            id: "three-ways-citations-fail",
            heading: "Three ways a citation can fail",
            paragraphs: [
              "It doesn't exist. The title, author or page sounds right but was made up. This happens because the assistant predicts what a plausible citation looks like.",
              "It exists but doesn't say that. The source is real, but the claim is stronger, older, narrower or simply absent when you read it yourself.",
              "It isn't the original. The source is a blog post or news story repeating a figure from somewhere else, and the figure changed along the way. The original is the organization, report, dataset or document where the fact was first published.",
            ],
          },
          {
            type: "callout",
            id: "citations-safety",
            tone: "safety",
            text: "Treat every link, citation, quote and number an AI assistant gives you as a lead to check, never as evidence. And keep confidential details out of your research prompts: describe the question in general terms.",
          },
        ],
      },
      {
        id: "plan-then-confirm",
        stage: "learn",
        title: "Plan with AI, confirm in the original",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "research-loop",
            heading: "A simple research loop",
            paragraphs: [
              "1. Write your question in one sentence, including why you need the answer and how recent it must be.",
              "2. Ask the assistant to break it into sub-questions and to suggest where the answers would be published: official statistics, a regulator or public body, an industry association, a company's own reports, original research.",
              "3. Ask for leads: claims, names of reports or organizations to look for. Copy them into your notes as unconfirmed.",
              "4. Find each lead in the original source yourself. Read the passage that supports it, not just the headline.",
              "5. Record what you found, where, and whether it confirmed, changed or contradicted the lead.",
            ],
          },
          {
            type: "worked_example",
            id: "hybrid-work-example",
            title: "Checking a claim before it goes into a proposal",
            scenario: "In this fictional example, Marta, an office manager at an invented company called Brightwell Logistics, wants to propose a hybrid-work pilot. She asks an AI assistant how common hybrid work is in her country. It replies that \"about 40% of office workers work from home at least one day a week\" and names a national labour survey as the source. The figure is invented: it stands for the kind of confident claim you have to check.",
            steps: [
              "Marta logs the claim as a lead, not a finding: \"40% hybrid, attributed to the national labour survey, unconfirmed\".",
              "She asks the assistant which body publishes that survey and what the relevant table would be called, then searches the statistics office's own website herself.",
              "In the survey she finds that the matching figure covers all employed people, not office workers, and is from two years ago. The number is close, but the claim the assistant made is not what the source says.",
              "She writes the finding as the source states it, with the year and population, and notes in her log that the AI's version overstated it.",
            ],
            takeaway: "The assistant saved Marta time finding where to look. The finding she can defend came from reading the original herself.",
            illustration: "hypothetical",
          },
        ],
      },
      {
        id: "source-log",
        stage: "learn",
        title: "Keep a source log",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "log-columns",
            heading: "What a source log records",
            paragraphs: [
              "A source log is a simple table you fill in as you go. One row per finding, with these columns: the finding in your own words; the source (title, publisher or author, date of publication); where in the source it appears (page, section or table); the date you opened it; and a status.",
              "Use three statuses: confirmed (you read it in the original), unconfirmed (still a lead, not yet found or only found second-hand), and contradicted (the original says something different). Unconfirmed leads can stay in your notes, but they don't go into your work as facts.",
            ],
          },
          {
            type: "text",
            id: "judge-the-source",
            heading: "Judge the source, not just the match",
            paragraphs: [
              "Finding a source that agrees is not the end. Ask: is this the original or a copy? Is it recent enough for my question? Who published it, and do they have a reason to present it one way? Does it cover the same place, group and time as my question?",
              "When two good sources disagree, record both and say so in your work instead of picking the one you like.",
            ],
          },
          {
            type: "callout",
            id: "log-tip",
            tone: "tip",
            text: "Fill in the log while you read, not afterwards. Reconstructing where a number came from a week later takes longer than the research did.",
          },
        ],
      },
      {
        id: "research-checks",
        stage: "practice",
        title: "Check your judgment",
        minutes: 5,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-cited-report",
            question: "An AI assistant answers your question with a statistic and the title of a report from a well-known industry association. You have ten minutes before a meeting. What's the best way to use it?",
            options: [
              { id: "use-with-citation", text: "Use the figure and name the report, since a well-known association is a credible source.", feedback: "A named source is still only a lead. The report may not exist, or may say something different. Naming it in a meeting would spread an unchecked claim with false authority." },
              { id: "find-or-flag", text: "Check the association's own site; if it isn't confirmed in time, say so or leave it out.", feedback: "Right. You either confirm it in the original or you label it honestly as unconfirmed. Both keep your work trustworthy under time pressure." },
              { id: "ask-ai-again", text: "Ask the assistant for the page number and a direct quote, and use the figure if it gives both.", feedback: "Asking again only gets another prediction. The assistant can confidently invent a page number and a quote; it can't stand in for opening the source." },
            ],
            answer: "find-or-flag",
            explanation: "AI-provided citations are leads. A finding becomes usable once you've read it in the original source; until then it's unconfirmed, and you say so or leave it out.",
          },
          {
            type: "knowledge_check",
            id: "check-original-source",
            question: "You're confirming an invented lead that \"three in four small businesses plan to raise prices this year\". Which source should go in your log as the original?",
            options: [
              { id: "news-article", text: "A news article that quotes the figure and mentions it comes from a chamber of commerce survey.", feedback: "The article is a useful pointer, but it's second-hand. Figures often change when repeated; use it to find the survey itself." },
              { id: "ai-summary", text: "The AI assistant's answer, saved as a screenshot, so you can show where the claim came from.", feedback: "A screenshot records where you got the lead, not where the fact comes from. It can't confirm anything." },
              { id: "survey-report", text: "The chamber of commerce's survey report itself, at the page that gives the figure.", feedback: "Right. This is where the figure was first published, and that page lets you check the sample, the date and the exact wording." },
              { id: "two-blogs", text: "Two separate blog posts that state the same figure and both name the chamber's survey.", feedback: "Two copies of the same claim don't make it original. They may both trace back to the same misquoted source." },
            ],
            answer: "survey-report",
            explanation: "The original source is where a fact was first published, along with its date, population and method. News stories and blogs help you find it but don't replace it.",
            illustration: "hypothetical",
          },
          {
            type: "knowledge_check",
            id: "check-contradicted",
            question: "In the original report, you find the figure the AI gave you, but it applies to a different country and is five years old. What should your source log say?",
            options: [
              { id: "mark-contradicted", text: "Mark it contradicted and record what the source says: the country, the year and the figure.", feedback: "Right. The original doesn't support the claim as the AI stated it. Logging what it really says gives you an accurate finding you can still use if it's relevant." },
              { id: "mark-confirmed", text: "Mark it confirmed, since the figure appears in the original report and the source is real.", feedback: "The number appears, but the claim was about a different place and time. Logging it as confirmed would let a misleading finding into your work." },
              { id: "delete-it", text: "Delete the row, because the AI got the claim wrong and a wrong lead isn't worth keeping.", feedback: "Deleting loses useful information: what the source really says, and that the AI got it wrong. Both help you and anyone reviewing your work later." },
            ],
            answer: "mark-contradicted",
            explanation: "A finding is confirmed only when the source supports the same claim for the same place, group and time. Recording contradictions keeps your log honest and stops the wrong version coming back.",
          },
        ],
      },
      {
        id: "research-plan",
        stage: "practice",
        title: "Exercise part 1: plan and gather leads",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "plan-research",
            title: "Turn a work question into leads",
            instructions: "Pick one real question from your work that needs facts, for example what customers in your field expect, how a process is usually done, or how something has changed recently. A marketer might ask what buyers in their niche expect from delivery times; a finance professional, how often small firms in their sector review their prices; a freelancer, what payment terms are usual for their kind of work; a remote worker, how distributed teams commonly run meetings across time zones; a founder, whether competitors in their market offer free trials; an IT support worker, until when a software vendor supports a product version. Keep confidential details out of the prompt.",
            steps: [
              "Write the question in one sentence, with why you need it and how recent the answer must be.",
              "Ask an AI assistant you use to break it into three to five sub-questions and to suggest which kinds of organizations would publish reliable answers.",
              "Ask it for specific leads: claims, figures or named reports that could answer the sub-questions.",
              "Start your source log and enter every lead with the status unconfirmed.",
            ],
            criteria: ["My question says why I need it and how recent the answer must be", "My prompts contained no confidential or personal data", "Every lead is in my log, marked unconfirmed"],
          },
        ],
      },
      {
        id: "research-confirm",
        stage: "practice",
        title: "Exercise part 2: confirm in original sources",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "confirm-leads",
            title: "Find the original for each lead",
            instructions: "Work through your leads in order of importance. Aim for three findings confirmed in original sources; if time runs out first, leave the rest marked unconfirmed and carry on later.",
            steps: [
              "For each lead, find where it was first published and open that source yourself.",
              "Read the passage that supports or contradicts the lead, not just the title or summary.",
              "Update the row: source title, publisher, date, the page or section, and the date you opened it.",
              "Set the status to confirmed, unconfirmed or contradicted, and rewrite the finding in your own words to match what the source actually says.",
            ],
            criteria: ["I opened every source I marked as confirmed", "Each confirmed finding matches what the source says, including place, group and date", "I wrote down any lead the AI got wrong"],
          },
        ],
      },
      {
        id: "research-finish",
        stage: "practice",
        title: "Exercise part 3: finish your findings",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "write-findings",
            title: "Write three sourced findings",
            instructions: "Turn your log into a short answer to your question that someone else could check. If you confirmed fewer than three findings, write the ones you have; don't fill the gap with unconfirmed leads.",
            steps: [
              "Write up to three findings, each one or two sentences, each followed by its original source.",
              "List any lead you couldn't confirm under a separate heading, marked unconfirmed.",
              "Note one place where two sources disagreed or where the evidence was thin, if there was one.",
              "Read your findings once more against the log and remove anything stronger than the sources support.",
            ],
            criteria: ["Each finding (aim for three) is tied to an original source I opened", "Unconfirmed leads are clearly marked and kept apart from findings", "No finding claims more than its source says"],
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-ai-role", prompt: "In research, what is an AI assistant's citation or statistic?", answer: "A lead to check, never evidence. It becomes a finding only after you read it in the original source." },
      { id: "card-citation-failures", prompt: "Name three ways an AI-provided citation can fail.", answer: "It doesn't exist; it exists but doesn't say that; or it's a second-hand copy rather than the original." },
      { id: "card-original", prompt: "What is an original source?", answer: "The place where a fact was first published, such as the report, dataset, official statistics or the organization's own document." },
      { id: "card-log-columns", prompt: "What goes in a source log row?", answer: "The finding, the source (title, publisher, date), where in the source it appears, when you opened it, and a status." },
      { id: "card-statuses", prompt: "What are the three statuses in a source log?", answer: "Confirmed, unconfirmed and contradicted." },
    ],
    explain: [
      { id: "what", prompt: "What question did you research, and which findings did you confirm in original sources?", minLength: 20 },
      { id: "how", prompt: "How did you get from the AI's leads to confirmed findings? Describe the steps you took for one lead.", minLength: 20 },
      { id: "problem", prompt: "What problem does your source log solve for you, or for someone who reads your findings?", minLength: 20 },
      { id: "learned", prompt: "What did checking the leads teach you, and what would you do differently next time you research with AI?", minLength: 20 },
    ],
    reflection: { prompt: "Which lead from your research turned out different in the original source, and what would have happened if you had used the AI's version?", minLength: 40 },
    summary: [
      "Use AI to sharpen the question, suggest where answers are published and generate leads.",
      "Every AI-provided link, citation, quote or number is a lead until you've read it in the original source.",
      "A source log with confirmed, unconfirmed and contradicted statuses keeps your findings traceable.",
      "Write findings to match what the source actually says, including place, group and date.",
    ],
    completion: ["Findings (aim for three), each tied to an original source you opened", "Any unconfirmed lead marked as such", "A source log with a status for every lead"],
    review: REVIEW,
    safetyNote: "Treat AI-provided links and citations as leads to check, never as evidence. Keep confidential and personal details out of research prompts.",
  },

  // ── 2. Disclosure ───────────────────────────────────────────────────────
  {
    id: "afz-disclose-ai-use",
    version: C02_REVIEWED,
    status: "preview",
    title: "Disclose AI use appropriately",
    description: "Decide when AI help in your work should be disclosed, and write a short, honest disclosure that says what AI did and who checked it.",
    skillId: "ai.disclosure",
    module: MODULE,
    order: 2,
    objectives: ["Decide whether AI help on a piece of work should be disclosed, giving a one-sentence reason", "Write a one- or two-sentence disclosure that says what AI did, what you did and who checked it"],
    technical: false,
    sections: [
      {
        id: "when-to-disclose",
        stage: "learn",
        title: "When to disclose",
        minutes: 5,
        blocks: [
          {
            type: "callout",
            id: "rules-first",
            tone: "safety",
            text: "Rules come first. If your employer, school, client, publisher or the platform you post on has disclosure rules, follow them; they override everything in this lesson. If you don't know whether rules exist, ask before you publish or submit.",
          },
          {
            type: "text",
            id: "disclosure-questions",
            heading: "Four questions to decide",
            paragraphs: [
              "Where no rule settles it, disclosure is a judgment about honesty and trust. Ask four questions about the piece of work.",
              "Is there a rule? Check the rules of whoever receives the work. Would the reader care? If someone would feel misled to learn AI was involved, they should be told. How much did AI do? Fixing spelling or suggesting a clearer sentence is different from drafting the content or generating an image. Is the work presented as personal? A signed opinion, a school assignment, a testimonial or a personal message carries an expectation that you wrote it.",
              "If the answer to any of the last three is yes, lean towards disclosing. Light editing help in routine work usually doesn't need a note, unless a rule says it does.",
            ],
          },
          {
            type: "text",
            id: "disclosure-not-excuse",
            heading: "Disclosure doesn't move responsibility",
            paragraphs: [
              "A note that AI helped doesn't make errors the AI's fault. You remain responsible for what you send, publish or submit, which is why a good disclosure also says who checked the work.",
            ],
          },
        ],
      },
      {
        id: "write-disclosure",
        stage: "learn",
        title: "Write a short, honest disclosure",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "disclosure-parts",
            heading: "What a good disclosure says",
            paragraphs: [
              "Keep it to one or two sentences with three parts: what AI did, what you did, and who checked it. For example: \"I used an AI assistant to draft the first version of this summary. I edited it and checked every figure against the original reports.\"",
              "Be specific without being technical. \"AI-assisted\" alone tells the reader little; \"AI suggested the outline; the text and analysis are mine\" tells them what to trust. Don't understate (\"minor help\" for a fully generated draft) and don't hide it in small print the reader won't see.",
            ],
          },
          {
            type: "worked_example",
            id: "four-pieces-example",
            title: "Four pieces of work, four decisions",
            scenario: "In this fictional example, Tomas, a project coordinator at an invented firm called Northlane Consulting, used an AI assistant on four things this week. His firm has no specific rule beyond \"be transparent with clients\".",
            steps: [
              "Internal meeting notes, where AI only fixed grammar: no disclosure. Light editing, routine, and no reader would feel misled.",
              "A client report whose first draft AI wrote from his outline: disclose, because his firm's rule asks for transparency with clients and AI did substantial work. \"The first draft was prepared with an AI assistant from our outline. Tomas Varga edited the content and checked all figures against client data.\"",
              "An illustration for a workshop slide generated by AI: disclose with a short caption, \"Image generated with AI\", because viewers may assume it's a photo or a designer's work.",
              "A personal thank-you note to a retiring colleague: he decides to rewrite it himself, because the note is meant to be personal and a disclosed AI draft would defeat its purpose.",
            ],
            takeaway: "The same tool needed four different decisions. What decided each one was the rules, the reader's expectations and how much the AI actually did.",
            illustration: "fictional",
          },
        ],
      },
      {
        id: "disclosure-checks",
        stage: "practice",
        title: "Check your judgment",
        minutes: 4,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-school-rule",
            question: "You're taking an evening course. The course rules say any AI use in assignments must be declared. You only used AI to suggest a better structure for your essay, then wrote every sentence yourself. What should you do?",
            options: [
              { id: "skip-minor", text: "Nothing; you wrote every sentence, so structure help is too minor to count as AI use.", feedback: "The course rule covers any AI use, and suggesting a structure is use. Your own sense of what's minor doesn't override the rule." },
              { id: "ask-teacher", text: "Ask the teacher whether structure suggestions count, and declare it only if they say yes.", feedback: "Asking is sensible when a rule is unclear, but this one isn't: it says any use. Declare it; you can still ask if you want to know for next time." },
              { id: "declare-structure", text: "Declare it: say AI suggested the structure and you wrote all the text yourself.", feedback: "Right. The rule requires it, and a specific note shows exactly what the AI did and what is your own work." },
            ],
            answer: "declare-structure",
            explanation: "When a rule exists, it decides. A specific disclosure (what AI did, what you did) meets the rule and gives an honest picture of the work.",
          },
          {
            type: "knowledge_check",
            id: "check-good-disclosure",
            question: "Your team publishes a guide for customers. AI drafted about half of it from your notes, and a colleague reviewed it for accuracy. Your organization asks for AI use to be noted on published content. Which note is best?",
            options: [
              { id: "vague-note", text: "\"This guide may include AI-generated content. Please check important details yourself.\"", feedback: "\"May include\" is evasive when you know AI drafted half of it. It doesn't say who checked the guide, and it pushes the checking onto readers." },
              { id: "specific-note", text: "\"AI drafted parts of this guide from our notes. Our support team edited and checked it.\"", feedback: "Right. It's short, honest about what AI did, and says that people edited and checked it." },
              { id: "no-note", text: "No note: a colleague reviewed it for accuracy, so the guide is now fully the team's work.", feedback: "Review doesn't remove the need for disclosure. Your organization's rule asks for a note, and AI drafted a substantial part." },
              { id: "blame-note", text: "\"Written by AI. Our team accepts no responsibility for errors the AI may have made.\"", feedback: "This overstates the AI's role and tries to shift responsibility. Your team published it and remains accountable for it." },
            ],
            answer: "specific-note",
            explanation: "A good disclosure says what AI did and who checked it, in plain words. It neither hides the help nor uses it to avoid responsibility.",
          },
          {
            type: "knowledge_check",
            id: "check-grammar-email",
            question: "You use an AI assistant to fix spelling and tighten sentences in a routine status email to your manager. Your workplace has no rule about AI disclosure. Do you need to disclose, and why?",
            options: [
              { id: "usually-not", text: "No: it's light editing of routine work, and no reader would feel misled.", feedback: "Right. Light editing of routine work doesn't change what the reader relies on. If a rule is introduced later, it takes priority." },
              { id: "always", text: "Yes: your manager relies on status emails, so the AI help should be noted.", feedback: "Disclosing is allowed, but nothing requires it for light edits: the facts and the content are still yours. Without a rule, the test is how much AI did and whether the reader would care." },
              { id: "never-internal", text: "No: internal messages don't need disclosure, whatever AI did in them.", feedback: "Wrong reason, and too broad. Internal work can need disclosure, for example when AI drafted an analysis your manager will rely on, or when your organization requires it." },
            ],
            answer: "usually-not",
            explanation: "Without a rule, weigh how much AI did and whether the reader would feel misled. Light edits on routine work usually don't need a note; substantial or personal work usually does.",
          },
        ],
      },
      {
        id: "disclosure-exercise",
        stage: "practice",
        title: "Exercise: four decisions",
        minutes: 6,
        blocks: [
          {
            type: "exercise",
            id: "decide-and-draft",
            title: "Decide and draft for four pieces of work",
            instructions: "Choose four pieces of work where you used, or could use, AI help: ideally a mix of internal and external, routine and personal. Use real examples from your week or realistic ones from your role. For example: a marketer's social post with an AI-generated image; a finance professional's monthly budget commentary; a freelancer's client deliverable; a remote worker's written update for a team in other time zones; a founder's investor update or product page; a developer's documentation or code where AI suggested parts.",
            steps: [
              "Find out which disclosure rules apply to each piece: your employer's, school's, client's or platform's. Write \"none found\" if there aren't any, and note who you could ask.",
              "For each piece, answer the four questions: is there a rule, would the reader care, how much did AI do, is it presented as personal?",
              "Write your decision, disclose or not, with a one-sentence reason.",
              "Where you decided to disclose, draft a one- or two-sentence note that says what AI did and who checked the work.",
            ],
            criteria: ["Four decisions, each with a reason", "I checked which rules apply before deciding", "Each disclosure says what AI did and who checked it", "No disclosure hides AI's role or shifts responsibility away from me"],
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-rules-override", prompt: "What overrides general guidance on disclosing AI use?", answer: "The rules of your employer, school, client, publisher or platform. Follow them, and ask if you're unsure whether any exist." },
      { id: "card-four-questions", prompt: "What four questions help you decide whether to disclose?", answer: "Is there a rule? Would the reader care? How much did AI do? Is the work presented as personal?" },
      { id: "card-disclosure-parts", prompt: "What should a short disclosure say?", answer: "What AI did, what you did, and who checked the work." },
      { id: "card-responsibility", prompt: "Does disclosing AI use move responsibility for errors?", answer: "No. You remain responsible for what you send, publish or submit." },
    ],
    explain: [
      { id: "what", prompt: "What four pieces of work did you decide on, and which of them will you disclose?", minLength: 20 },
      { id: "how", prompt: "How did you reach your decisions? Say which rules you checked and which of the four questions mattered most.", minLength: 20 },
      { id: "problem", prompt: "What problem does a short, specific disclosure solve for the people who receive your work?", minLength: 20 },
      { id: "learned", prompt: "What did you learn about disclosure, and what will you check first next time you use AI on work for others?", minLength: 20 },
    ],
    reflection: { prompt: "Which of your four decisions was hardest, and what would make that kind of decision easier next time?", minLength: 40 },
    summary: [
      "Your employer's, school's, client's or platform's rules decide first.",
      "Without a rule, weigh whether the reader would care, how much AI did and whether the work is presented as personal.",
      "A good disclosure is short and specific: what AI did, what you did, who checked it.",
      "Disclosure is about honesty; it never moves responsibility away from you.",
    ],
    completion: ["Four decisions, each with a reason", "Disclosures that say what AI did and who checked it", "Applicable rules checked for each piece of work"],
    review: REVIEW,
    safetyNote: "Follow your employer's, school's, client's and platform's disclosure rules; they override the general guidance in this lesson.",
  },

  // ── 3. Personal AI use policy ───────────────────────────────────────────
  {
    id: "afz-personal-ai-policy",
    version: C02_REVIEWED,
    status: "preview",
    title: "Write a personal AI use policy",
    description: "Write one page of rules for which tasks you use AI for, which data never goes in, how you check results, who reviews and when you disclose, then test it on real tasks.",
    skillId: "ai.personal-policy",
    module: MODULE,
    order: 3,
    objectives: ["Write a one-page personal AI use policy covering allowed tasks, data that never goes in, checking, review and disclosure", "Test the policy on two real tasks and fix each gap the tests reveal"],
    technical: false,
    sections: [
      {
        id: "why-a-policy",
        stage: "learn",
        title: "Why write your own rules",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "decide-once",
            heading: "Decide once, not every time",
            paragraphs: [
              "Every time you reach for an AI assistant you make small decisions: is this a good task for it, can I paste this, how carefully do I check, does anyone need to know? Made in a hurry, those decisions drift. A personal policy makes them once, calmly, so the busy version of you follows the careful version's rules.",
              "It also turns the earlier lessons into habits: protecting confidential information, verifying claims, keeping a person in charge of decisions and disclosing honestly.",
            ],
          },
          {
            type: "text",
            id: "five-areas",
            heading: "The five areas your policy covers",
            paragraphs: [
              "Allowed tasks: what you use AI for, such as first drafts, rewording, brainstorming, planning, summarizing documents you're allowed to share. Add tasks you don't use it for, like final decisions about people.",
              "Forbidden data: what never goes into an AI tool, such as passwords and access codes, personal data about anyone, and confidential work data, unless your organization has approved a tool for it.",
              "Verification: how you check output, for example confirming every fact, figure and quote in an original source and re-reading summaries against the source.",
              "Review: who looks at AI-assisted work before it counts. Most work is reviewed by you; decisions affecting people, money, health or legal matters also get a second person or the responsible owner.",
              "Disclosure: when you say AI helped and how you phrase it, starting with whatever rules apply to you.",
            ],
          },
          {
            type: "callout",
            id: "organization-first",
            tone: "safety",
            text: "Your personal policy sits inside your organization's rules, never above them. Where your employer, school or clients have AI rules or an approved-tools list, your policy follows them and can only be stricter.",
          },
        ],
      },
      {
        id: "policy-template",
        stage: "learn",
        title: "The template and a worked example",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "template",
            heading: "The course template",
            paragraphs: [
              "Use these headings, with two to five short, specific rules under each. Keep it to one page.",
              "1. Rules I follow first: the organization, school, client or platform rules that apply to me. 2. Tools I use: which tools, with which data settings checked. 3. Tasks I use AI for, and tasks I don't. 4. Data that never goes in. 5. How I check results. 6. Who reviews what. 7. When and how I disclose. 8. When I review this policy.",
              "Write rules you could actually follow on a busy day. \"Be careful with data\" is a wish; \"Replace client names with roles before pasting anything\" is a rule.",
            ],
          },
          {
            type: "worked_example",
            id: "policy-example",
            title: "Priya's first draft, tested and fixed",
            scenario: "In this fictional example, Priya is a coordinator at an invented nonprofit, Riverside Community Trust. Her organization asks staff to use only its approved AI assistant and never to enter information about the people it supports.",
            steps: [
              "She writes rules under each heading, for example: \"I use AI for first drafts of newsletters, meeting agendas and grant outlines. I don't use it to decide who receives support.\" and \"No names, contact details or case details of anyone we support, ever.\"",
              "Under checking: \"Every figure, date and quote is confirmed in our own records or an original source. Summaries are re-read against the original.\" Under review: \"Anything sent to a funder is read by my manager.\"",
              "She tests it on a real task: drafting a funder update. The test shows a gap: her notes contain a story about one family. She adds a rule: \"Stories are rewritten without identifying details before AI sees them, and the family's consent is confirmed separately.\"",
              "Under disclosure she writes: \"Funder documents: note that AI helped draft them, as our policy requires. Internal notes: no note unless AI wrote most of it.\" She sets a review date three months out.",
            ],
            takeaway: "The test on a real task found a gap the first draft missed. A policy is finished only when it holds up on your actual work.",
            illustration: "fictional",
          },
        ],
      },
      {
        id: "policy-checks",
        stage: "practice",
        title: "Check your judgment",
        minutes: 5,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-specific-rule",
            question: "Which of these is the most useful rule for the \"how I check results\" section of a personal AI policy?",
            options: [
              { id: "double-check", text: "\"I always read AI output carefully and double-check anything that looks wrong.\"", feedback: "The intent is right, but it doesn't say what to check or how, so on a busy day it's easy to skim and call it checked." },
              { id: "trust-good-tools", text: "\"I fully check output from new tools; tools I've used for months get a quick skim.\"", feedback: "Familiar tools still produce errors. How carefully you check should depend on the kind of claim, not how often you use the tool." },
              { id: "ask-ai-verify", text: "\"I ask the AI to list its sources and confirm its answer before I use it.\"", feedback: "The tool can invent sources and confidently confirm its own mistakes. Its self-check can't replace you reading the original source." },
              { id: "facts-in-source", text: "\"Before sending, I confirm every fact, figure and quote in an original source.\"", feedback: "Right. It names exactly what to check, how and when, so you can follow it and tell whether you did." },
            ],
            answer: "facts-in-source",
            explanation: "Good policy rules are specific enough to follow and to check yourself against: what, how and when. Vague intentions don't survive a busy week.",
          },
          {
            type: "knowledge_check",
            id: "check-conflict",
            question: "Your draft policy allows summarizing meeting transcripts with an AI assistant. Then you learn your employer only allows its approved tool for internal documents, and you've been using a different one. What do you do?",
            options: [
              { id: "change-policy", text: "Switch transcripts to the approved tool or stop using AI for them, and update your policy.", feedback: "Right. Your organization's rules come first; your personal policy can match or be stricter, never looser." },
              { id: "keep-own", text: "Keep your rule: it's your personal policy, and the transcripts aren't very sensitive.", feedback: "A personal policy can't override your employer's. Whether something is sensitive enough is the organization's call when it has a rule." },
              { id: "anonymize", text: "Keep using your own tool, but remove names and project details from transcripts first.", feedback: "Removing names is a good habit, but it doesn't make an unapproved tool approved. The rule is about which tool, not only which data." },
            ],
            answer: "change-policy",
            explanation: "Your personal policy sits inside your organization's rules. When they conflict, the organization's rule wins and your policy is updated to match.",
          },
          {
            type: "knowledge_check",
            id: "check-review-rule",
            question: "You use AI to draft a recommendation on which supplier your team should choose. What should your policy's review section say for work like this?",
            options: [
              { id: "self-only", text: "\"I review it myself, and if I'm confident in the figures it can go straight to the decision.\"", feedback: "Your review matters, but a decision with financial consequences should also be seen by the person responsible for it, not only by the author." },
              { id: "owner-reviews", text: "\"The decision owner reviews anything affecting money or contracts, and knows what AI drafted.\"", feedback: "Right. A person accountable for the decision reviews it, knowing where AI was involved, which is what human oversight means in practice." },
              { id: "no-ai", text: "\"AI is never used for supplier decisions; I compare suppliers myself to avoid any risk.\"", feedback: "That's a possible rule, but stricter than needed. AI can help draft a comparison; the safeguard is review by the decision owner, not a blanket ban." },
            ],
            answer: "owner-reviews",
            explanation: "The review section says who checks which kind of work. Work that affects money, people, health, contracts or legal matters needs the accountable person's review, not just the author's.",
          },
        ],
      },
      {
        id: "policy-draft-limits",
        stage: "practice",
        title: "Exercise part 1: tasks and data",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "draft-tasks-data",
            title: "Draft the first half of your policy",
            instructions: "Open a blank page with the eight template headings. Fill in the first four. Write it yourself; you can ask an AI assistant to suggest headings or tighten wording, but don't paste confidential details into it. Name the data you really handle. For example: a marketer's customer lists and unreleased campaign plans; a finance professional's client accounts and unpublished results; a freelancer's client files covered by a contract; a remote worker's internal meeting notes and shared-drive links; a founder's investor terms and customer data; a developer's or IT support worker's passwords, access keys and system logs.",
            steps: [
              "Under \"Rules I follow first\", list the organization, school, client or platform rules that apply to you, or write \"none known\" and who you will ask.",
              "Under \"Tools I use\", list each tool and whether you've checked its data and training settings.",
              "Under \"Tasks\", list three to five tasks you use AI for and at least one you don't.",
              "Under \"Data that never goes in\", name the specific kinds of secrets, personal data and confidential work data you handle.",
            ],
            criteria: ["Every rule is specific enough that I could tell whether I followed it", "My forbidden-data list names the real kinds of data I handle", "My rules don't conflict with any organization rules that apply to me"],
          },
        ],
      },
      {
        id: "policy-draft-checks",
        stage: "practice",
        title: "Exercise part 2: checking, review and disclosure",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "draft-checks-review",
            title: "Draft the second half of your policy",
            instructions: "Fill in the remaining four headings and trim the whole policy to one page.",
            steps: [
              "Under \"How I check results\", write what you check (facts, figures, quotes, summaries) and how.",
              "Under \"Who reviews what\", say which work you review yourself and which needs a second person or the decision owner.",
              "Under \"When and how I disclose\", write when you disclose and a one-sentence example note, starting with any rules that apply.",
              "Under \"When I review this policy\", set a date, for example three months from now or after your next change of role or tools.",
            ],
            criteria: ["The policy covers allowed tasks, forbidden data, verification, review and disclosure", "It fits on one page", "It has a review date"],
          },
        ],
      },
      {
        id: "policy-test",
        stage: "practice",
        title: "Exercise part 3: test it on real tasks",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "test-policy",
            title: "Run two real tasks through your policy",
            instructions: "Choose two real tasks from your week where you would use AI. Walk through each one using only your policy.",
            steps: [
              "For each task, check: is it an allowed task, what data would it need, what will you check, who reviews it, and does it need disclosure?",
              "Note anywhere the policy was unclear, silent or impossible to follow.",
              "Fix each gap with a new or clearer rule.",
              "Save the final version where you'll see it: it is the draft of the one-page policy you hand in for the capstone.",
            ],
            criteria: ["Tested against two real tasks from my week", "Every gap the tests found has been fixed in the policy", "The final policy is saved somewhere I can find it"],
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-five-areas", prompt: "Which five areas must a personal AI use policy cover?", answer: "Allowed tasks, forbidden data, verification, review and disclosure." },
      { id: "card-org-rules", prompt: "How does your personal policy relate to your organization's AI rules?", answer: "It sits inside them. It can match or be stricter, never looser." },
      { id: "card-good-rule", prompt: "What makes a policy rule useful?", answer: "It is specific enough to follow on a busy day and to tell afterwards whether you followed it." },
      { id: "card-review-who", prompt: "Which AI-assisted work needs review by someone other than you?", answer: "Work that affects people, money, health, contracts or legal matters: the decision owner or a second person reviews it." },
      { id: "card-test-policy", prompt: "How do you know your policy is finished?", answer: "It holds up when you run real tasks through it, and you've fixed the gaps those tests found." },
    ],
    explain: [
      { id: "what", prompt: "What does your one-page policy say? Give one rule from each of the five areas.", minLength: 20 },
      { id: "how", prompt: "How does your policy work on a real task? Walk through one of your two test tasks using only its rules.", minLength: 20 },
      { id: "problem", prompt: "Which risk or recurring decision in your work does your policy settle, and how?", minLength: 20 },
      { id: "learned", prompt: "What gap did testing on real tasks reveal, and how did you change the policy to fix it?", minLength: 20 },
    ],
    reflection: { prompt: "Which rule in your policy will be hardest to keep on a busy day, and what will help you keep it?", minLength: 40 },
    summary: [
      "A personal AI policy decides once what you'd otherwise decide in a hurry.",
      "It covers allowed tasks, forbidden data, verification, review and disclosure, inside your organization's rules.",
      "Specific rules beat good intentions: say what, how and when.",
      "Test the policy on real tasks and fix the gaps; it is the base of your capstone.",
    ],
    completion: ["One page covering allowed tasks, forbidden data, verification steps, review and disclosure", "Tested against two real tasks from your week", "A review date set"],
    review: REVIEW,
    safetyNote: "Your policy must cover confidential data, verification and who reviews AI-assisted work, and it must follow any rules your employer, school or clients already have.",
  },

  // ── 4. Measure value ────────────────────────────────────────────────────
  {
    id: "afz-measure-value",
    version: C02_REVIEWED,
    status: "preview",
    title: "Measure whether AI actually helps",
    description: "Set up a simple log of time and problems for a recurring task, with and without AI, and practise deciding with evidence whether to keep, change or stop using AI for it.",
    skillId: "ai.measure-value",
    module: MODULE,
    order: 4,
    objectives: ["Set up a log of minutes and problems for one recurring task, with and without AI", "Decide to keep, change or stop using AI for a task, citing average times and problem counts"],
    technical: false,
    sections: [
      {
        id: "what-to-measure",
        stage: "learn",
        title: "What to measure",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "feels-faster",
            heading: "Feeling faster isn't the same as being faster",
            paragraphs: [
              "AI often feels like a big time saver because the first draft appears in seconds. But the first draft isn't the finished work. Writing the prompt, reading the output, checking facts, fixing errors and redoing parts all take time too, and that time is easy to forget.",
              "The only way to know whether AI helps with a task is to measure the whole task, from start to finished, and to compare it with doing it without AI.",
            ],
          },
          {
            type: "text",
            id: "two-measures",
            heading: "Two simple measures: time and problems",
            paragraphs: [
              "Time: minutes from starting the task to having a version you'd actually send or use, including prompting, checking and fixing. Note it each time you do the task.",
              "Problems: issues you or a reviewer found before or after it went out, such as a wrong fact, a missed point, the wrong tone, or a request for changes. Count them and write a few words about each. A task that's ten minutes faster but needs two corrections a week may not be a win.",
              "Pick a recurring task you do at least a few times a week, so two weeks of normal work gives you enough runs to compare. Logging a run takes about a minute and happens while you work, not in a learning session.",
            ],
          },
          {
            type: "callout",
            id: "privacy-measures",
            tone: "safety",
            text: "Record only times and problem counts with short neutral descriptions. Don't record personal data about colleagues or customers, or whose mistakes they were, and don't put the log itself into an AI tool if it contains work details.",
          },
        ],
      },
      {
        id: "compare-and-decide",
        stage: "learn",
        title: "Compare fairly, then decide",
        minutes: 5,
        blocks: [
          {
            type: "text",
            id: "fair-comparison",
            heading: "Make the comparison fair",
            paragraphs: [
              "Measure the same task both ways, for example alternate days with and without AI, or one week without then one week with. Keep the quality bar the same: both versions must be good enough to use.",
              "Expect the first few AI runs to be slower while you learn the prompts. Note that, and look at the later runs when you decide.",
            ],
          },
          {
            type: "text",
            id: "keep-change-stop",
            heading: "Keep, change or stop",
            paragraphs: [
              "Keep: AI saves meaningful time and problems are no worse than without it. Change: there's promise, but the time goes into fixing the same kind of problem, so change the prompt, the step AI does, or the check. Then measure again. Stop: no real time saved, or more problems, or the risk isn't worth it.",
              "Write the decision down with the evidence behind it: average time each way, problem counts and one sentence on why.",
            ],
          },
          {
            type: "worked_example",
            id: "weekly-report-example",
            title: "Two weeks of a daily summary task",
            scenario: "In this fictional example, Daniel, a team lead at an invented retailer called Harbor & Pine, writes a short daily summary of open customer issues for his team. He thinks AI is saving him a lot of time and decides to measure it. His figures are invented to show the method.",
            steps: [
              "Week one without AI: five summaries, averaging 25 minutes each, with one problem found (a missed issue).",
              "Week two with AI, using anonymized issue notes: averaging 14 minutes each, but four problems found, three of them the AI merging two separate issues into one.",
              "He sees the time saving is real, but the problems are a pattern, not chance. Decision: change. He adds to his prompt \"list each issue separately; never combine issues\" and adds a check step: count the issues in the notes and in the summary.",
              "He measures one more week: 16 minutes on average, one problem. Decision: keep, with the new check written into his workflow.",
            ],
            takeaway: "Measuring turned a feeling into a decision, and showed exactly which change would make AI worth keeping.",
            illustration: "fictional",
          },
        ],
      },
      {
        id: "measure-checks",
        stage: "practice",
        title: "Check your judgment",
        minutes: 5,
        blocks: [
          {
            type: "knowledge_check",
            id: "check-what-counts",
            question: "You're timing a task done with AI. Which time should you record?",
            options: [
              { id: "generation-time", text: "The time the AI took to produce its output, since that's the part AI changes.", feedback: "That's only a small part of the task. It leaves out prompting, reading, checking and fixing, which is where most of the time goes." },
              { id: "prompt-time", text: "The time spent writing the prompt plus the AI's time, since that's your active work.", feedback: "Closer, but it still stops before checking and fixing, so it would make AI look faster than it is." },
              { id: "whole-task", text: "From starting to a version you'd send or use, including checking and fixing.", feedback: "Right. Only the whole task compares fairly with doing it without AI." },
            ],
            answer: "whole-task",
            explanation: "Measure the whole task, start to usable result, both with and without AI. Partial timings hide the cost of checking and fixing.",
          },
          {
            type: "knowledge_check",
            id: "check-decision",
            question: "Suppose that after two weeks of logging, a task takes 20 minutes with AI versus 30 without, but the AI version has needed a correction after sending three times, always because of an outdated figure. What's the best decision?",
            options: [
              { id: "keep-anyway", text: "Keep, since saving ten minutes each time outweighs three corrections in two weeks.", feedback: "Corrections after sending cost time and trust that your timings don't show. A repeated, fixable pattern is a reason to change, not to accept it." },
              { id: "stop-now", text: "Stop, since repeated errors after sending show AI isn't safe for this task.", feedback: "Stopping is too hasty when the problem has a clear cause. A targeted change might keep the time saved and remove the errors." },
              { id: "change-and-remeasure", text: "Change: add a check of every figure against the current source, then measure again.", feedback: "Right. The problem has a single, clear cause, so you fix that step and check whether the saving survives." },
              { id: "measure-longer", text: "Keep logging for another month without changes, so the pattern is certain.", feedback: "More data on a known pattern won't tell you much more. Change the workflow and measure the new version instead." },
            ],
            answer: "change-and-remeasure",
            explanation: "Keep, change or stop depends on time and problems together. A repeated problem with a clear cause usually means change the workflow, then measure again.",
            illustration: "hypothetical",
          },
          {
            type: "knowledge_check",
            id: "check-privacy",
            question: "A colleague reviews your AI-assisted drafts and finds problems. What belongs in your measurement log?",
            options: [
              { id: "neutral-counts", text: "The date, minutes taken, and problem count with a neutral note like \"wrong date in summary\".", feedback: "Right. That's enough to see patterns and decide, without personal data about anyone." },
              { id: "reviewer-notes", text: "Your colleague's name and a note on how thorough each of their reviews was, for context.", feedback: "That's personal data about a colleague and isn't needed to judge the task. Keep the log about the work, not the people." },
              { id: "full-drafts", text: "Full copies of each draft and their comments, pasted into an AI assistant to find patterns.", feedback: "That puts work details and a colleague's comments into an AI tool and goes far beyond what you need. Counts and short descriptions are enough." },
            ],
            answer: "neutral-counts",
            explanation: "Record time and problem counts with short neutral notes. Leave out personal data about colleagues, and keep work details out of AI tools.",
          },
        ],
      },
      {
        id: "measure-setup",
        stage: "practice",
        title: "Exercise part 1: set up your log",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "setup-log",
            title: "Choose a task and set up your log",
            instructions: "Pick one recurring task you do at least a few times a week and that your personal AI policy allows. For example: a marketer's social post drafts; a finance assistant's replies to routine invoice questions; a freelancer's replies to new client enquiries; a remote worker's written daily update; a founder's answers to customer questions; an IT support worker's ticket replies. Everything in this exercise happens now; the logging itself happens during your normal work over the next two weeks.",
            steps: [
              "Write down the task and what \"finished and usable\" means for it.",
              "Decide how you'll compare, for example the first week without AI and the second with, or alternating days.",
              "Create a log with these columns: date, with or without AI, minutes from start to usable, problems found, short neutral note.",
              "Add a first baseline entry: the last time you did the task without AI, with your best estimate of the minutes and any problems, marked \"estimate\".",
              "Set a reminder for each workday of the next two weeks to log every run of the task as you finish it. It takes about a minute.",
            ],
            criteria: ["The task recurs often enough for at least four runs each way", "\"Finished and usable\" is defined, and the log has its columns and a first baseline entry marked as an estimate", "A reminder to log each run is set", "The log records times and problem counts only, with no personal data about colleagues or customers"],
          },
          {
            type: "callout",
            id: "value-log-project",
            tone: "tip",
            text: "Your plan schedules a project called \"Two-week AI value log\" at least two weeks after this lesson. In that session you review your real log and make your keep, change or stop decision with the evidence. Today you practise that decision on an example log.",
          },
        ],
      },
      {
        id: "measure-decide",
        stage: "practice",
        title: "Exercise part 2: practise the decision",
        minutes: 5,
        blocks: [
          {
            type: "exercise",
            id: "practise-decision",
            title: "Decide on a fictional two-week log",
            instructions: "Ines, a fictional support agent at an invented online shop, logged a task she does several times a week: drafting replies to refund questions from a template. All her figures are invented for practice. Without AI, four runs: 18, 20, 17 and 19 minutes, with one problem (a missing order reference). With AI, six runs: 24 and 21 minutes while she learned the prompt, then 12, 11, 13 and 12 minutes, with three problems, each one a refund deadline copied from an out-of-date policy.",
            steps: [
              "Work out the average time with AI and without, leaving out the first two AI runs because she was still learning.",
              "Count the problems each way and look for repeats with the same cause.",
              "Decide keep, change or stop, and write one or two sentences giving the evidence.",
              "If you chose change, write the exact change to the prompt, step or check that would fix the repeated problem.",
            ],
            criteria: ["I found the averages: about 18.5 minutes without AI and 12 minutes with it, after the learning runs", "I spotted that all three AI problems have the same cause", "My decision cites the averages and problem counts; if it's change, the specific change is written down"],
            illustration: "fictional",
          },
        ],
      },
    ],
    flashcards: [
      { id: "card-whole-task", prompt: "What time do you record when measuring an AI-assisted task?", answer: "The whole task, from starting to a usable result, including prompting, checking and fixing." },
      { id: "card-two-measures", prompt: "What two things do you measure to judge whether AI helps?", answer: "Time taken and problems found, for the same task with and without AI." },
      { id: "card-three-decisions", prompt: "What are the three possible decisions after measuring?", answer: "Keep, change (then measure again) or stop." },
      { id: "card-when-change", prompt: "When is \"change\" usually the right decision?", answer: "When AI saves time but the same kind of problem keeps appearing with a clear cause you can fix." },
      { id: "card-log-privacy", prompt: "What stays out of a measurement log?", answer: "Personal data about colleagues or customers, including who made which mistake." },
    ],
    explain: [
      { id: "what", prompt: "Which task did you set up your log for, and what does \"finished and usable\" mean for it?", minLength: 20 },
      { id: "how", prompt: "How will your log compare the task with and without AI fairly? Describe the columns and the plan for the two weeks.", minLength: 20 },
      { id: "problem", prompt: "What question about AI and this task will two weeks of entries answer for you?", minLength: 20 },
      { id: "learned", prompt: "What did deciding on Ines's log teach you, and what will you watch for in your own log?", minLength: 20 },
    ],
    reflection: { prompt: "Before you start measuring, which task do you expect AI to help with most, and what result would change your mind?", minLength: 40 },
    summary: [
      "Measure the whole task, from start to usable, both with and without AI.",
      "Track two things: time and problems found, logged as you work, about a minute per run.",
      "Decide keep, change or stop, and write down the evidence behind it.",
      "Your real decision comes in the scheduled \"Two-week AI value log\" project, once you have two weeks of entries.",
      "Record times and problem counts only; never personal data about colleagues or customers.",
    ],
    completion: [
      "A log set up for one recurring task, with \"finished and usable\" defined and a first baseline entry",
      "A reminder set to log each run during the next two weeks",
      "A keep, change or stop decision practised on the fictional log, citing averages and problem counts",
      "The log contains no personal data about colleagues or customers",
    ],
    review: REVIEW,
    safetyNote: "Record time and error counts only, with no personal data about colleagues or customers, and keep work details out of AI tools when analyzing your log.",
  },
];
