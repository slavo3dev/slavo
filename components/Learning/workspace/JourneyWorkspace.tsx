"use client";

import { Lock } from "lucide-react";
import type { ActivePlanResponse, SkillsResponse } from "lib/learning/api/contracts";
import { Badge, Card, PageHeader, type BadgeTone } from "@/components/ui";
import { GoalCard } from "./GoalCard";
import { LoadGate } from "./WorkspaceStates";
import { useV1 } from "./useV1";

type Skill = SkillsResponse["skills"][number];

const STATE: Record<Skill["state"], { label: string; tone: BadgeTone }> = {
  demonstrated: { label: "Demonstrated", tone: "success" },
  credited: { label: "Credited from placement", tone: "neutral" },
  completed: { label: "Completed", tone: "neutral" },
  practise_again: { label: "Practise again", tone: "accent" },
  needs_mentor_review: { label: "Needs a mentor review", tone: "accent" },
  available: { label: "Available", tone: "outline" },
  locked: { label: "Locked", tone: "outline" },
};

/** My Journey: the saved roadmap by month, each skill's state, and why a locked skill waits. */
export function JourneyWorkspace() {
  const plan = useV1<ActivePlanResponse>("/plan");
  const skills = useV1<SkillsResponse>("/skills");
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:py-12">
      <PageHeader eyebrow="Your workspace" title="My journey" description="Your roadmap month by month. Completing a lesson and demonstrating it are shown separately." actions={<a className="text-sm font-medium" href="/api/v1/me/roadmap" download>Download PDF roadmap</a>} />
      <GoalCard />
      <LoadGate load={plan.load} label="your plan">
        {(active) => (
          <LoadGate load={skills.load} label="your skills">
            {(data) => <Months active={active} skills={data.skills} />}
          </LoadGate>
        )}
      </LoadGate>
    </div>
  );
}

function Months({ active, skills }: { active: ActivePlanResponse; skills: Skill[] }) {
  const { plan } = active;
  const done = skills.filter((skill) => skill.state === "demonstrated" || skill.state === "credited").length;
  return (
    <div className="space-y-4">
      <p className="text-sm text-secondary">
        {plan.trackName}: {plan.startDate} to {plan.endDate}. {done} of {skills.length} skills demonstrated or credited.
      </p>
      {plan.months.map((month) => {
        const monthSkills = skills.filter((skill) => skill.month === month.index + 1);
        return (
          <Card as="section" key={month.index} aria-labelledby={`month-${month.index}`}>
            <h2 id={`month-${month.index}`} className="text-lg font-semibold text-primary">
              Month {month.index + 1}: {month.objective}
            </h2>
            <p className="mt-1 text-sm text-secondary">
              Milestone by {month.endDate}: {month.milestone}
            </p>
            <ul className="mt-3 space-y-2">
              {monthSkills.map((skill) => (
                <li key={skill.skillId} className="rounded-xl border border-border bg-white px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-primary">{skill.title}</span>
                    <span className="flex flex-wrap gap-1.5">
                      {skill.safety ? <Badge tone="outline">Safety topic</Badge> : null}
                      {skill.refreshDue ? <Badge tone="accent">Refresh due</Badge> : null}
                      <Badge tone={STATE[skill.state].tone}>{STATE[skill.state].label}</Badge>
                    </span>
                  </div>
                  {skill.lockedBy.length ? (
                    <p className="mt-1 flex gap-1.5 text-xs text-muted">
                      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Unlocks after you demonstrate {skill.lockedBy.map((item) => item.title).join(", ")}.
                    </p>
                  ) : skill.recommendedAfter.length ? (
                    <p className="mt-1 text-xs text-muted">Recommended after {skill.recommendedAfter.map((item) => item.title).join(", ")} (preview lesson: not locked).</p>
                  ) : null}
                  {skill.state === "needs_mentor_review" ? <p className="mt-1 text-xs text-muted">You&rsquo;ve used all of this lesson&rsquo;s new questions. A mentor review can confirm your understanding.</p> : null}
                </li>
              ))}
              {!monthSkills.length ? <li className="text-sm text-muted">Projects and practice this month.</li> : null}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
