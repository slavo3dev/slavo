import { FC } from "react";

const learningStages = [
  {
    title: "Learn in focused bursts",
    label: "Microlearning",
    description: "Take one useful idea at a time, in a session small enough to fit real life.",
  },
  {
    title: "Practice with purpose",
    label: "Deliberate practice",
    description: "Work on a specific skill, check your result, and use feedback to improve.",
  },
  {
    title: "Make it real, then repeat",
    label: "Application and reflection",
    description: "Build something tangible, share it, and revisit what you learned in the next cycle.",
  },
];

export const Solution: FC = () => (
    <section id="learning-system" aria-labelledby="learning-system-heading" className="bg-primary px-6 py-16 text-white sm:py-24 lg:px-8">
    <div className="mx-auto max-w-7xl">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-glow">The Slavo Learning System</p>
        <h2 id="learning-system-heading" className="mt-3 text-3xl text-white sm:text-4xl">Learning that moves into the real world.</h2>
        <p className="mt-4 leading-7 text-border">Small lessons build understanding. Deliberate practice builds skill. Real projects make it useful, while feedback and reflection start the cycle again.</p>
      </div>
      <ul className="mt-10 grid gap-x-10 gap-y-8 border-t border-secondary pt-7 md:grid-cols-3">
        {learningStages.map((stage, index) => (
          <li key={stage.title} className="border-t border-secondary pt-5">
            <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.12em] text-border">
              <span className="font-mono text-sm text-glow">0{index + 1}</span>
              {stage.label}
            </p>
            <h3 className="mt-3 text-xl font-semibold text-white">{stage.title}</h3>
            <p className="mt-2 text-sm leading-6 text-border">{stage.description}</p>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

