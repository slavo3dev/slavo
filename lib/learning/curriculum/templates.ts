import type { CurriculumTemplate, ProjectTemplate, TemplateMonth } from "./types";

/**
 * Versioned curriculum templates (04 §2.4). Each template has exactly one
 * month per plan month, each ending on a milestone. Longer marketing plans
 * add skills and projects (research, channels, testing, automation and team
 * leadership), not repetition. AI From Zero offers 3 months only until
 * longer content exists.
 */
export const TEMPLATES_VERSION = "templates.2026-12-28.1";

const core = (...ids: string[]) => ids.map((id) => ({ id, priority: "core" as const }));
const elective = (...ids: string[]) => ids.map((id) => ({ id, priority: "elective" as const }));

// ── Projects ──────────────────────────────────────────────────────────────
const safeUseChecklist: ProjectTemplate = {
  id: "afz.project.safe-use-checklist",
  title: "Safe-use checklist",
  brief: "A one-page checklist you run before you use AI at work: what never goes into an AI tool, what you verify and how, and who reviews the result before anyone relies on it.",
  requirements: [
    "Six or more yes-or-no items: at least two on data that never goes in, two on verifying claims, and two on review and sign-off",
    "Every item is a check you can answer in under a minute, not a general value such as \"be careful\"",
    "Used on two real tasks that need no confidential data, noting for each the task and any item you answered \"no\"",
    "One change made to the checklist because of what the two tasks showed",
  ],
  skills: ["data.confidentiality", "ai.verify-claims", "ai.human-oversight"],
  minutes: 30,
  completion: ["Six or more yes-or-no items covering data, verification and review", "Used on two non-sensitive tasks, with a note for each", "At least one change made from what the tasks showed"],
};

const verifiedSummary: ProjectTemplate = {
  id: "afz.project.verified-summary",
  title: "Verified summary",
  brief: "An AI-assisted summary of your own notes or a public report, with every point checked against the original.",
  requirements: [
    "A source you may use with AI: your own notes or a public report, with no confidential or personal data",
    "A summary of 5–8 points, improved with at least one prompt change",
    "Each point marked with where it comes from in the source, such as a page, section or heading",
    "A change log of every point the AI added, changed or overstated, and whether you removed or corrected it",
  ],
  skills: ["ai.summarize-faithfully", "ai.iterate"],
  minutes: 30,
  completion: ["Every point traced to a place in the source", "Every added or changed point removed or corrected, and logged", "No confidential or personal data used"],
};

const afzCapstone: ProjectTemplate = {
  id: "afz.capstone.personal-ai-policy",
  title: "Capstone: your personal AI use policy and workflow",
  brief: "A reusable AI-assisted workflow for one recurring task linked to your goal, run three times under a one-page personal AI policy, with a decision based on your notes.",
  requirements: [
    "A one-page policy with at least one concrete rule for each of five areas: tasks you use AI for, data that never goes in, how you verify, who reviews, and when you disclose",
    "A written workflow for one recurring task linked to a goal you chose: when it starts, what goes in (with confidential details removed or an approved tool named), a reusable prompt with placeholders, the human checks and the finished output",
    "Three runs on real material you may use or on invented material, each with the date, total minutes including checking and fixing, and any problem found (runs already in your two-week value log count if they used this workflow)",
    "Your usual time for the task without AI, for comparison",
    "A keep, change or stop decision that cites the three runs; if change, the specific change",
  ],
  skills: ["ai.personal-policy", "ai.everyday-tasks", "data.confidentiality", "ai.verify-claims", "ai.human-oversight"],
  minutes: 90,
  completion: ["Policy has a concrete rule for each of the five areas", "Workflow written so someone else could follow it, prompt and checks included", "Three runs logged with minutes and problems, with no personal data about colleagues or customers", "Decision cites the run notes and names the next step"],
};

/**
 * The measure-value lesson sets up the log; the learner logs each run during normal work
 * (about a minute a run, outside sessions); this project, two weeks later, is the decision.
 */
const valueLog: ProjectTemplate = {
  id: "afz-value-log",
  title: "Two-week AI value log",
  brief: "Review the log you kept for two weeks on one recurring task, with and without AI, and decide whether to keep, change or stop using AI for it.",
  requirements: ["Your log: date, with or without AI, minutes, and any correction or problem for each run", "Average minutes with and without AI, and the count of problems for each", "A keep, change or stop decision that cites those numbers", "If the decision is change: the specific change, written down"],
  skills: ["ai.measure-value"],
  minutes: 15,
  completion: ["The log covers about two weeks of runs", "The decision cites the averages and problem counts", "The log contains no personal data about colleagues or customers"],
  after: { skillId: "ai.measure-value", days: 14 },
  sessionsOnly: true,
};

const campaignBrief: ProjectTemplate = {
  id: "mkt.project.campaign-brief",
  title: "AI-assisted campaign brief",
  brief: "A one-page campaign brief drafted with AI from your audience research and edited to your brand.",
  requirements: ["Objective, audience, message, channels, budget range and success metric", "Every claim verified or removed", "A short note of what you changed from the AI draft"],
  skills: ["mkt.campaign-brief", "mkt.audience-research", "mkt.brand-voice"],
  minutes: 60,
  completion: ["All six sections present", "Claims verified", "Edit note written"],
};

const competitorPack: ProjectTemplate = {
  id: "mkt.project.competitor-research",
  title: "Competitor research pack",
  brief: "A comparison of three competitors' positioning, offers and channels, with a source for every fact.",
  requirements: ["Comparison table for three competitors", "A source for every cell", "Two opportunities for your brand"],
  skills: ["mkt.competitor-research", "ai.research-with-sources"],
  minutes: 60,
  completion: ["Every fact sourced", "Two opportunities, each tied to evidence"],
};

const insightPack: ProjectTemplate = {
  id: "mkt.project.customer-insights",
  title: "Customer insight report",
  brief: "Three insights from anonymized customer feedback, each backed by quotes you checked.",
  requirements: ["20 or more pieces of anonymized feedback", "Three insights with two quotes each", "One recommended action per insight"],
  skills: ["mkt.customer-insights", "ai.summarize-faithfully"],
  minutes: 60,
  completion: ["Feedback anonymized", "Insights backed by checked quotes"],
};

const contentCalendar: ProjectTemplate = {
  id: "mkt.project.content-calendar",
  title: "Content calendar with AI",
  brief: "A month of content for one channel, planned with AI and reviewed with your workflow.",
  requirements: ["Four weekly themes tied to a goal", "Four finished pieces with review logs", "One piece adapted for a second channel"],
  skills: ["mkt.content-workflow", "mkt.brand-safety"],
  minutes: 75,
  completion: ["Four reviewed pieces", "Brand-safety checklist passed for each"],
};

const channelLaunch: ProjectTemplate = {
  id: "mkt.project.channel-launch",
  title: "Channel launch pack",
  brief: "A coordinated launch across email and social for one offer, from one brief.",
  requirements: ["A three-email sequence", "A two-week social plan with four drafted posts", "A shared claim check across all pieces"],
  skills: ["mkt.email-marketing", "mkt.social-media", "mkt.campaign-brief"],
  minutes: 75,
  completion: ["Every piece traces to the brief", "Claims checked across all pieces"],
};

const performanceReport: ProjectTemplate = {
  id: "mkt.project.performance-report",
  title: "Monthly performance report",
  brief: "A one-page report that turns a month of campaign data into decisions.",
  requirements: ["Headline results by channel", "Three findings tied to numbers", "Three decisions with owners"],
  skills: ["mkt.reporting", "mkt.campaign-analysis"],
  minutes: 60,
  completion: ["Every number matches the data", "Decisions tied to findings"],
};

const testReadout: ProjectTemplate = {
  id: "mkt.project.test-plan",
  title: "Copy test plan and readout",
  brief: "A planned copy test with a hypothesis and a readout template, run on real or sample data.",
  requirements: ["Hypothesis, metric, audience and duration", "Two variants that differ in one way", "A readout separating result from interpretation"],
  skills: ["mkt.copy-testing", "mkt.experiment-design"],
  minutes: 60,
  completion: ["Plan complete before the test starts", "Readout doesn't over-claim"],
};

const automatedReport: ProjectTemplate = {
  id: "mkt.project.automated-report",
  title: "Automated weekly report",
  brief: "A no-code automation that gathers your weekly marketing numbers, with a human check before sharing.",
  requirements: ["Workflow map with automation points", "A working no-code automation on sample data", "Owner, switch-off step and human check documented"],
  skills: ["mkt.automate-reporting", "auto.map-a-workflow", "auto.triggers-actions"],
  minutes: 90,
  completion: ["Automation runs end to end", "Documentation complete"],
};

const teamGuidelines: ProjectTemplate = {
  id: "mkt.project.team-guidelines",
  title: "Team AI guidelines",
  brief: "One page of AI rules and an approval flow for a marketing team, with an impact baseline.",
  requirements: ["Rules for data, claims, disclosure and approvals", "An approval flow naming roles", "A time-and-quality baseline for two tasks"],
  skills: ["mkt.ai-guidelines", "ai.measure-value"],
  minutes: 60,
  completion: ["Guidelines cover all four areas", "Baseline recorded"],
};

const mktCapstone = (minutes: number, extra: string[] = []): ProjectTemplate => ({
  id: "mkt.capstone.ai-campaign-playbook",
  title: "Capstone: AI campaign playbook",
  brief: "Plan, produce and review a complete AI-assisted campaign, and write the playbook your team could reuse.",
  requirements: [
    "Campaign brief built on verified audience research",
    "Three channel variants that pass the brand-safety checklist",
    "A review log for every published piece",
    "A results plan with one metric per channel",
    ...extra,
  ],
  skills: ["mkt.campaign-brief", "mkt.content-workflow", "mkt.brand-safety", "mkt.campaign-analysis"],
  minutes,
  completion: ["Every requirement delivered", "Playbook steps another marketer could follow"],
});

// ── Shared months ─────────────────────────────────────────────────────────
const mktSafeMonth: TemplateMonth = {
  milestone: "Use AI safely in marketing",
  objective: "Use AI for marketing drafts without leaking data, publishing unverified claims or going off-brand.",
  skills: core("ai.limits", "data.confidentiality", "ai.verify-claims", "ai.human-oversight", "mkt.marketing-fundamentals", "mkt.brand-safety", "ai.prompt-structure"),
  completion: ["Marketing snapshot written for one product", "Three AI ads reviewed with the brand-safety checklist", "Every safety lesson's completion criteria met"],
};

// ── Templates ─────────────────────────────────────────────────────────────
export const templates: CurriculumTemplate[] = [
  {
    id: "ai-from-zero.3m",
    version: "ai-from-zero.3m.tpl.3",
    trackId: "ai-from-zero",
    durationMonths: 3,
    title: "AI From Zero: 3-month foundation",
    summary: "Safe, practical AI literacy: limits, confidentiality, verification, prompting and a personal AI workflow.",
    months: [
      {
        milestone: "Use AI safely",
        objective: "Explain what AI can and can't do, keep sensitive data out, verify claims and keep a person responsible.",
        skills: core("ai.limits", "ai.how-llms-work", "data.confidentiality", "ai.verify-claims", "ai.human-oversight", "ai.prompt-structure"),
        project: safeUseChecklist,
        completion: [
          "Safe-use checklist written, used on two non-sensitive tasks and improved once",
          "Every month-one lesson finished, including its practical exercise",
          "Checklist names the data that never goes into an AI tool in my work, and who reviews AI-assisted work before it's used",
        ],
      },
      {
        milestone: "Get useful results",
        objective: "Get reliable drafts and summaries from AI on everyday tasks, with context, iteration and a bias check.",
        skills: [...core("ai.context-and-examples", "ai.iterate", "ai.summarize-faithfully", "ai.everyday-tasks", "ai.bias-fairness"), ...elective("ai.choose-tools")],
        project: verifiedSummary,
        completion: [
          "Verified summary delivered, every point traced to the source, with a change log",
          "Three everyday tasks done with AI, each with a human check and its total time noted",
          "One prompt improved by changing one thing at a time, before and after kept",
          "One AI output checked for one-sided or stereotyped wording, and fixed if needed",
        ],
      },
      {
        milestone: "Make AI part of your work",
        objective: "Research with traceable sources, disclose AI use, measure the value, and write your own AI policy.",
        skills: [...core("ai.disclosure", "ai.personal-policy"), ...elective("ai.research-with-sources", "ai.measure-value")],
        project: valueLog,
        capstone: afzCapstone,
        completion: [
          "A short disclosure written for one piece of AI-assisted work, or a note of why none is needed",
          "Capstone delivered: policy, written workflow and three logged runs",
          "Keep, change or stop decision recorded, citing the run notes",
        ],
      },
    ],
    outcomeSkills: {
      "Explain what generative AI can and cannot do": ["ai.limits", "ai.how-llms-work"],
      "Check AI-generated claims against original sources": ["ai.verify-claims", "ai.summarize-faithfully", "ai.research-with-sources"],
      "Choose when to draft with AI, verify, or ask a qualified person": ["ai.human-oversight", "ai.everyday-tasks", "ai.disclosure"],
      "Keep passwords, private work data and personal information out of AI tools": ["data.confidentiality", "ai.choose-tools", "ai.personal-policy"],
    },
  },
  {
    id: "ai-for-marketing.3m",
    version: "ai-for-marketing.3m.tpl.1",
    trackId: "ai-for-marketing",
    durationMonths: 3,
    title: "AI for Marketing: 3-month core",
    summary: "Safe AI use, brand voice, audience research, a campaign brief, content workflow and campaign analysis.",
    months: [
      mktSafeMonth,
      {
        milestone: "Brief and create with AI",
        objective: "Turn audience research into an on-brand campaign brief and content you can publish.",
        skills: core("ai.context-and-examples", "ai.iterate", "mkt.brand-voice", "mkt.audience-research", "mkt.campaign-brief", "mkt.content-workflow"),
        project: campaignBrief,
        completion: ["Campaign brief delivered", "One piece of content with a complete review log"],
      },
      {
        milestone: "Measure and ship a campaign",
        objective: "Read campaign results honestly and ship a complete AI-assisted campaign.",
        skills: [...core("data.spreadsheet-basics", "mkt.campaign-analysis"), ...elective("mkt.repurpose-content")],
        capstone: mktCapstone(120),
        completion: ["Capstone campaign delivered", "Results plan with one metric per channel"],
      },
    ],
    outcomeSkills: {
      "Write campaign briefs with AI that match your brand and audience": ["mkt.campaign-brief", "mkt.brand-voice", "mkt.audience-research"],
      "Produce and repurpose content with a review checklist": ["mkt.content-workflow", "mkt.repurpose-content"],
      "Analyze campaign results and explain them clearly": ["mkt.campaign-analysis", "data.spreadsheet-basics"],
      "Apply brand safety, disclosure and fact-checking rules": ["mkt.brand-safety", "ai.verify-claims"],
    },
  },
  {
    id: "ai-for-marketing.6m",
    version: "ai-for-marketing.6m.tpl.1",
    trackId: "ai-for-marketing",
    durationMonths: 6,
    title: "AI for Marketing: 6 months",
    summary: "The core plus customer and competitor research, a content system across channels, and monthly reporting.",
    months: [
      mktSafeMonth,
      {
        milestone: "Prompt and brief with AI",
        objective: "Get on-brand drafts with context, examples and your voice guide, and summarize research faithfully.",
        skills: core("ai.context-and-examples", "ai.iterate", "mkt.brand-voice", "ai.summarize-faithfully", "mkt.audience-research"),
        completion: ["Voice guide tested on a draft", "Three audience hypotheses tested against evidence"],
      },
      {
        milestone: "AI for research and insight",
        objective: "Turn customer feedback and competitor information into verified insights.",
        skills: [...core("ai.research-with-sources", "mkt.customer-insights"), ...elective("mkt.competitor-research")],
        project: insightPack,
        completion: ["Customer insight report delivered", "Every insight backed by checked quotes"],
      },
      {
        milestone: "Create campaigns and content",
        objective: "Brief a campaign and run a content workflow across channels.",
        skills: [...core("mkt.campaign-brief", "mkt.content-workflow"), ...elective("mkt.repurpose-content", "mkt.social-media")],
        project: contentCalendar,
        completion: ["Campaign brief and content calendar delivered", "Review log for every piece"],
      },
      {
        milestone: "Measure and report",
        objective: "Analyze results and write a report that leads to decisions.",
        skills: core("data.spreadsheet-basics", "mkt.campaign-analysis", "mkt.reporting"),
        project: performanceReport,
        completion: ["Monthly report delivered", "Every number checked against the data"],
      },
      {
        milestone: "Capstone",
        objective: "Plan, produce, review and measure a complete AI-assisted campaign, and document it as a playbook.",
        skills: elective("mkt.email-marketing"),
        capstone: mktCapstone(150, ["A one-page monthly report template for the campaign"]),
        completion: ["Capstone playbook delivered", "Playbook reviewed against the brand-safety checklist"],
      },
    ],
    outcomeSkills: {
      "Write campaign briefs with AI that match your brand and audience": ["mkt.campaign-brief", "mkt.brand-voice", "mkt.audience-research", "mkt.customer-insights"],
      "Produce and repurpose content with a review checklist": ["mkt.content-workflow", "mkt.repurpose-content", "mkt.social-media", "mkt.email-marketing"],
      "Analyze campaign results and explain them clearly": ["mkt.campaign-analysis", "mkt.reporting", "data.spreadsheet-basics"],
      "Apply brand safety, disclosure and fact-checking rules": ["mkt.brand-safety", "ai.verify-claims", "ai.research-with-sources"],
    },
  },
  {
    id: "ai-for-marketing.9m",
    version: "ai-for-marketing.9m.tpl.1",
    trackId: "ai-for-marketing",
    durationMonths: 9,
    title: "AI for Marketing: 9 months",
    summary: "The 6-month plan plus multichannel launches, copy testing and experiments, responsible visuals, privacy-safe personalization and search content.",
    months: [
      mktSafeMonth,
      {
        milestone: "Prompt and brief with AI",
        objective: "Get on-brand drafts with context, examples and your voice guide, and summarize research faithfully.",
        skills: core("ai.context-and-examples", "ai.iterate", "mkt.brand-voice", "ai.summarize-faithfully", "mkt.audience-research"),
        completion: ["Voice guide tested on a draft", "Three audience hypotheses tested against evidence"],
      },
      {
        milestone: "AI for research and insight",
        objective: "Turn customer feedback and competitor information into verified insights.",
        skills: core("ai.research-with-sources", "mkt.customer-insights", "mkt.competitor-research"),
        project: competitorPack,
        completion: ["Competitor research pack delivered", "Customer insights backed by checked quotes"],
      },
      {
        milestone: "Create campaigns and content",
        objective: "Brief a campaign and run a reviewed content workflow.",
        skills: core("mkt.campaign-brief", "mkt.content-workflow", "mkt.repurpose-content"),
        project: contentCalendar,
        completion: ["Content calendar delivered", "Review log for every piece"],
      },
      {
        milestone: "Launch across channels",
        objective: "Coordinate email, social and search content from one brief.",
        skills: [...core("mkt.email-marketing", "mkt.social-media"), ...elective("mkt.seo-content")],
        project: channelLaunch,
        completion: ["Channel launch pack delivered", "Claims checked across every channel"],
      },
      {
        milestone: "Measure and report",
        objective: "Analyze results and write a report that leads to decisions.",
        skills: core("data.spreadsheet-basics", "mkt.campaign-analysis", "mkt.reporting"),
        project: performanceReport,
        completion: ["Monthly report delivered", "Every number checked against the data"],
      },
      {
        milestone: "Test and improve",
        objective: "Run copy tests and experiments that produce trustworthy answers, and check outputs for bias.",
        skills: [...core("mkt.copy-testing", "mkt.experiment-design"), ...elective("ai.bias-fairness")],
        project: testReadout,
        completion: ["Test plan written before launch", "Readout separates result from interpretation"],
      },
      {
        milestone: "Responsible creative and personalization",
        objective: "Use AI visuals with rights and disclosure checks, and personalize within privacy rules.",
        skills: [...core("ai.disclosure", "mkt.visual-assets"), ...elective("mkt.personalization-privacy")],
        completion: ["Three visuals reviewed against the rights checklist", "Segments designed with their consent basis"],
      },
      {
        milestone: "Capstone",
        objective: "Deliver a tested, multichannel AI-assisted campaign and its playbook.",
        skills: [],
        capstone: mktCapstone(180, ["One copy test planned with a hypothesis", "Disclosure decisions for any AI-generated visuals"]),
        completion: ["Capstone playbook delivered", "Test plan and disclosure decisions included"],
      },
    ],
    outcomeSkills: {
      "Write campaign briefs with AI that match your brand and audience": ["mkt.campaign-brief", "mkt.brand-voice", "mkt.audience-research", "mkt.customer-insights", "mkt.competitor-research"],
      "Produce and repurpose content with a review checklist": ["mkt.content-workflow", "mkt.repurpose-content", "mkt.email-marketing", "mkt.social-media", "mkt.seo-content"],
      "Analyze campaign results and explain them clearly": ["mkt.campaign-analysis", "mkt.reporting", "mkt.copy-testing", "mkt.experiment-design"],
      "Apply brand safety, disclosure and fact-checking rules": ["mkt.brand-safety", "ai.verify-claims", "ai.disclosure", "mkt.visual-assets", "mkt.personalization-privacy"],
    },
  },
  {
    id: "ai-for-marketing.12m",
    version: "ai-for-marketing.12m.tpl.1",
    trackId: "ai-for-marketing",
    durationMonths: 12,
    title: "AI for Marketing: 12 months",
    summary: "The 9-month plan plus no-code automation of reporting, tool selection, measuring AI's impact and leading AI adoption in a team.",
    months: [
      mktSafeMonth,
      {
        milestone: "Prompt and brief with AI",
        objective: "Get on-brand drafts with context, examples and your voice guide, and summarize research faithfully.",
        skills: core("ai.context-and-examples", "ai.iterate", "mkt.brand-voice", "ai.summarize-faithfully", "mkt.audience-research"),
        completion: ["Voice guide tested on a draft", "Three audience hypotheses tested against evidence"],
      },
      {
        milestone: "AI for research and insight",
        objective: "Turn customer feedback and competitor information into verified insights.",
        skills: core("ai.research-with-sources", "mkt.customer-insights", "mkt.competitor-research"),
        project: competitorPack,
        completion: ["Competitor research pack delivered", "Customer insights backed by checked quotes"],
      },
      {
        milestone: "Create campaigns and content",
        objective: "Brief a campaign and run a reviewed content workflow.",
        skills: core("mkt.campaign-brief", "mkt.content-workflow", "mkt.repurpose-content"),
        project: contentCalendar,
        completion: ["Content calendar delivered", "Review log for every piece"],
      },
      {
        milestone: "Launch across channels",
        objective: "Coordinate email, social and search content from one brief.",
        skills: [...core("mkt.email-marketing", "mkt.social-media"), ...elective("mkt.seo-content")],
        project: channelLaunch,
        completion: ["Channel launch pack delivered", "Claims checked across every channel"],
      },
      {
        milestone: "Measure and report",
        objective: "Analyze results and write a report that leads to decisions.",
        skills: core("data.spreadsheet-basics", "mkt.campaign-analysis", "mkt.reporting"),
        project: performanceReport,
        completion: ["Monthly report delivered", "Every number checked against the data"],
      },
      {
        milestone: "Test and improve",
        objective: "Run copy tests and experiments that produce trustworthy answers, and check outputs for bias.",
        skills: [...core("mkt.copy-testing", "mkt.experiment-design"), ...elective("ai.bias-fairness")],
        project: testReadout,
        completion: ["Test plan written before launch", "Readout separates result from interpretation"],
      },
      {
        milestone: "Responsible creative and personalization",
        objective: "Use AI visuals with rights and disclosure checks, and personalize within privacy rules.",
        skills: [...core("ai.disclosure", "mkt.visual-assets"), ...elective("mkt.personalization-privacy")],
        completion: ["Three visuals reviewed against the rights checklist", "Segments designed with their consent basis"],
      },
      {
        milestone: "Find work worth automating",
        objective: "Find and map the repetitive marketing work that automation could take over.",
        skills: core("ai.everyday-tasks", "auto.identify-repetitive-work", "auto.map-a-workflow"),
        completion: ["A week of recurring tasks logged", "One workflow mapped with automation points"],
      },
      {
        milestone: "Automate one reporting task (no code)",
        objective: "Choose a suitable tool and automate the data gathering for a recurring report, keeping a human check.",
        skills: [...core("auto.triggers-actions", "mkt.automate-reporting"), ...elective("ai.choose-tools")],
        project: automatedReport,
        completion: ["Automation runs end to end on sample data", "Owner, switch-off step and human check documented"],
      },
      {
        milestone: "Lead AI adoption",
        objective: "Measure AI's impact honestly and set guidelines a marketing team can follow.",
        skills: [...core("ai.measure-value", "mkt.ai-guidelines"), ...elective("mkt.measure-ai-impact")],
        project: teamGuidelines,
        completion: ["Team guidelines delivered", "Impact baseline for two tasks"],
      },
      {
        milestone: "Capstone",
        objective: "Deliver a tested, automated, multichannel AI-assisted campaign with team guidelines.",
        skills: [],
        capstone: mktCapstone(240, ["One copy test planned with a hypothesis", "An automated weekly results report with a human check", "Team AI guidelines applied to the campaign"]),
        completion: ["Capstone playbook delivered", "Automation and guidelines included"],
      },
    ],
    outcomeSkills: {
      "Write campaign briefs with AI that match your brand and audience": ["mkt.campaign-brief", "mkt.brand-voice", "mkt.audience-research", "mkt.customer-insights", "mkt.competitor-research"],
      "Produce and repurpose content with a review checklist": ["mkt.content-workflow", "mkt.repurpose-content", "mkt.email-marketing", "mkt.social-media", "mkt.seo-content"],
      "Analyze campaign results and explain them clearly": ["mkt.campaign-analysis", "mkt.reporting", "mkt.copy-testing", "mkt.experiment-design", "mkt.automate-reporting", "mkt.measure-ai-impact"],
      "Apply brand safety, disclosure and fact-checking rules": ["mkt.brand-safety", "ai.verify-claims", "ai.disclosure", "mkt.visual-assets", "mkt.personalization-privacy", "mkt.ai-guidelines"],
    },
  },
];

export function getTemplate(trackId: string, durationMonths: number): CurriculumTemplate | undefined {
  return templates.find((template) => template.trackId === trackId && template.durationMonths === durationMonths);
}

/** Durations with a curriculum template (the curriculum engine's readiness, separate from the catalog's planned durations). */
export function templateDurations(trackId: string): number[] {
  return templates.filter((template) => template.trackId === trackId).map((template) => template.durationMonths).sort((a, b) => a - b);
}
