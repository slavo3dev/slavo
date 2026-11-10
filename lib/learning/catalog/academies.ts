import type { Academy } from "./types";
import { CATALOG_VERSION } from "./reference";

/** The four academies (01 §3). An academy groups tracks; it is not a separate product. */
export const academies: Academy[] = [
  {
    id: "ai-for-everyone",
    slug: "ai-for-everyone",
    name: "AI for Everyone",
    promise: "Use AI confidently and safely in your profession.",
    description:
      "Practical AI for people who don't write code: marketers, accountants, HR partners, sales teams, project managers, business owners and creators. You learn to use AI on your real work, check what it produces, and keep confidential information safe.",
    whoItsFor: [
      "Non-technical professionals who want to save time with AI",
      "Managers and business owners deciding where AI fits",
      "Anyone starting from zero who wants a safe, practical start",
    ],
    whatYouLearn: [
      "What AI can and cannot do, and how to verify its output",
      "Writing prompts that fit your job and your data",
      "Profession-specific workflows, from campaign briefs to month-end reports",
      "Protecting confidential and personal information",
    ],
    icon: "Sparkles",
    position: 1,
    catalogVersion: CATALOG_VERSION,
  },
  {
    id: "software-engineering",
    slug: "software-engineering",
    name: "Software Engineering",
    promise: "Build software, from fundamentals to shipped products.",
    description:
      "Learn to program in JavaScript or Python, use AI as an engineering tool with review and testing, and ship a real product. Built for career changers and for developers growing their skills.",
    whoItsFor: [
      "Career changers moving into a software role",
      "Developers adding a new language or AI-assisted workflows",
      "Students who want a structured, project-based route",
    ],
    whatYouLearn: [
      "Programming fundamentals in JavaScript or Python",
      "Building, testing and deploying real applications",
      "Using AI coding assistants with review and verification",
      "Shipping a portfolio project from idea to launch",
    ],
    icon: "Code2",
    position: 2,
    catalogVersion: CATALOG_VERSION,
  },
  {
    id: "ai-engineering-automation",
    slug: "ai-engineering-automation",
    name: "AI Engineering & Automation",
    promise: "Automate work and build AI-powered systems, with or without code.",
    description:
      "Find the repetitive work in your week, automate it safely with human approval where it matters, and measure the time saved. Start with no-code tools and go as far as building AI agents with code.",
    whoItsFor: [
      "Operations, finance and marketing teams with repetitive processes",
      "Business owners who want a leaner operation",
      "Developers building LLM applications and agents",
    ],
    whatYouLearn: [
      "Mapping workflows and spotting automation opportunities",
      "Triggers, actions, conditions and integrations",
      "Human approval, verification and data protection",
      "Measuring time saved and documenting projects",
    ],
    icon: "Workflow",
    position: 3,
    catalogVersion: CATALOG_VERSION,
  },
  {
    id: "digital-careers-remote-life",
    slug: "digital-careers-remote-life",
    name: "Digital Careers & Remote Life",
    promise: "Build a location-independent career.",
    description:
      "Land remote work, start freelancing, turn a skill into a digital business, and build a professional brand people trust. Practical career and business skills; no code required.",
    whoItsFor: [
      "Professionals who want to work remotely",
      "Freelancers and people planning to go independent",
      "Anyone building a personal brand or a first online offer",
    ],
    whatYouLearn: [
      "Finding and winning remote roles",
      "Pricing, proposals and client management for freelancers",
      "Validating and launching a simple digital offer",
      "A portfolio and online presence that show your work",
    ],
    icon: "Globe2",
    position: 4,
    catalogVersion: CATALOG_VERSION,
  },
];
