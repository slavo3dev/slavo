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
    <section id="learning-system" aria-labelledby="learning-system-heading" className="bg-[#102a43] px-6 py-12 text-white sm:py-16 lg:px-8">
    <div className="mx-auto max-w-7xl">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b8d7f5]">The Slavo Learning System</p>
        <h2 id="learning-system-heading" className="mt-3 text-3xl text-white sm:text-4xl">Learning that moves into the real world.</h2>
        <p className="mt-4 leading-7 text-[#d9e8f7]">Small lessons build understanding. Deliberate practice builds skill. Real projects make it useful, while feedback and reflection start the cycle again.</p>
      </div>
      <ul className="mt-10 grid gap-x-10 gap-y-8 border-t border-[#47617b] pt-7 md:grid-cols-3">
        {learningStages.map((stage) => (
          <li key={stage.title} className="border-t border-[#47617b] pt-5">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#b8d7f5]">{stage.label}</p>
            <h3 className="mt-3 text-xl font-semibold text-white">{stage.title}</h3>
            <p className="mt-2 text-sm leading-6 text-[#d9e8f7]">{stage.description}</p>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

