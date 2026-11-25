"use client";

import { useId, useRef, useState } from "react";
import { CalendarClock, Lock } from "lucide-react";
import type { ActivePlanResponse, ScheduleResponse, SkillsResponse } from "lib/learning/api/contracts";
import { eventId, v1 } from "lib/learning/api/client";
import { Badge, Button, Card, PageHeader, type BadgeTone } from "@/components/ui";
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

const KIND: Record<ScheduleResponse["sessions"][number]["kind"], string> = { roadmap: "Study day", buffer: "Catch-up (free day on the roadmap)", after_end: "Catch-up (after the roadmap)" };

/**
 * My Journey (B5, B6): the adaptive schedule (where the remaining work now falls, and the
 * projected finish), then the initial roadmap by month with each skill's state. The two are
 * kept apart: the roadmap's dates are the plan as first made; the schedule moves with the learner.
 */
export function JourneyWorkspace() {
  const plan = useV1<ActivePlanResponse>("/plan");
  const skills = useV1<SkillsResponse>("/skills");
  const schedule = useV1<ScheduleResponse>("/schedule");
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:py-12">
      <PageHeader
        eyebrow="Your workspace"
        title="My journey"
        description="Where your remaining work falls now, and your initial roadmap month by month. Completing a lesson and demonstrating it are shown separately."
        actions={
          <a className="text-sm font-medium" href="/api/v1/me/roadmap" download>
            Download PDF (schedule and roadmap)
          </a>
        }
      />
      <GoalCard />
      <LoadGate load={schedule.load} label="your schedule">
        {(data) => <Schedule schedule={data} />}
      </LoadGate>
      <LoadGate load={plan.load} label="your plan">
        {(active) => (
          <LoadGate load={skills.load} label="your skills">
            {(data) => <Months active={active} skills={data.skills} onChange={skills.reload} />}
          </LoadGate>
        )}
      </LoadGate>
    </div>
  );
}

function Schedule({ schedule }: { schedule: ScheduleResponse }) {
  const next = schedule.sessions.slice(0, 6);
  const late = schedule.projectedEndDate && schedule.projectedEndDate > schedule.plannedEndDate;
  return (
    <Card as="section" aria-labelledby="adaptive-schedule">
      <h2 id="adaptive-schedule" className="flex items-center gap-2 text-lg font-semibold text-primary">
        <CalendarClock className="h-5 w-5 text-accent" aria-hidden="true" />
        Your adaptive schedule
      </h2>
      {schedule.complete ? (
        <p className="mt-2 text-sm text-secondary">Every lesson on your roadmap is done. Reviews keep coming back on your study days when they&rsquo;re due.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-secondary">
            {schedule.projectedEndDate ? (
              <>
                At one session per study day, you&rsquo;d finish around <strong className="text-primary">{schedule.projectedEndDate}</strong>. Your initial roadmap ends {schedule.plannedEndDate}
                {late ? "; missed days and time for checks and explanations move the end later." : "."}
              </>
            ) : (
              <>Your remaining work can&rsquo;t all be placed yet (a lesson is waiting for a check). Your initial roadmap ends {schedule.plannedEndDate}.</>
            )}
            {schedule.behindDays ? ` You're about ${schedule.behindDays} study ${schedule.behindDays === 1 ? "day" : "days"} behind the roadmap; nothing you've done is lost.` : ""}
          </p>
          <p className="mt-1 text-xs text-muted">
            This assumes a session on each study day and that each check passes. It&rsquo;s worked out again from your progress every time, and never changes what you&rsquo;ve completed.
            {schedule.assumesMentorReview.length ? ` It also assumes the mentor review of ${schedule.assumesMentorReview.map((item) => item.title).join(", ")} confirms your understanding.` : ""}
          </p>
          {next.length ? (
            <>
              <h3 className="mt-4 text-sm font-semibold text-primary">Your next {next.length === 1 ? "session" : `${next.length} sessions`}</h3>
              <ol className="m-0 list-none p-0 mt-2 space-y-2">
                {next.map((session) => (
                  <li key={session.date} className="rounded-xl border border-border bg-white px-3 py-2.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-primary">{session.date}</span>
                      <span className="text-xs text-muted">
                        {KIND[session.kind]} · about {session.minutes} min{session.reviews ? ` · ${session.reviews} ${session.reviews === 1 ? "review" : "reviews"}` : ""}
                      </span>
                    </div>
                    <p className="mt-1 text-secondary">{session.items.map((item) => (item.plannedDate < session.date ? `${item.title} (planned ${item.plannedDate})` : item.title)).join(" · ")}</p>
                  </li>
                ))}
              </ol>
            </>
          ) : null}
        </>
      )}
    </Card>
  );
}

function Months({ active, skills, onChange }: { active: ActivePlanResponse; skills: Skill[]; onChange: () => void }) {
  const { plan } = active;
  const done = skills.filter((skill) => skill.state === "demonstrated" || skill.state === "credited").length;
  return (
    <section aria-labelledby="initial-roadmap" className="space-y-4">
      <div>
        <h2 id="initial-roadmap" className="text-lg font-semibold text-primary">
          Your initial roadmap
        </h2>
        <p className="mt-1 text-sm text-secondary">
          {plan.trackName}, as first planned: {plan.startDate} to {plan.endDate}. These dates don&rsquo;t move; your adaptive schedule above does. {done} of {skills.length} skills demonstrated or credited.
        </p>
      </div>
      {plan.months.map((month) => {
        const monthSkills = skills.filter((skill) => skill.month === month.index + 1);
        return (
          <Card as="section" key={month.index} aria-labelledby={`month-${month.index}`}>
            <h3 id={`month-${month.index}`} className="text-lg font-semibold text-primary">
              Month {month.index + 1}: {month.objective}
            </h3>
            <p className="mt-1 text-sm text-secondary">
              Planned milestone by {month.endDate}: {month.milestone}
            </p>
            <ul className="m-0 list-none p-0 mt-3 space-y-2">
              {monthSkills.map((skill) => (
                <li key={skill.skillId} className="rounded-xl border border-border bg-white px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-primary">{skill.title}</span>
                    <span className="flex flex-wrap gap-1.5">
                      {skill.safety ? <Badge tone="outline">Safety topic</Badge> : null}
                      {skill.gating === "guided" ? <Badge tone="outline">Preview lesson</Badge> : null}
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
                    <p className="mt-1 text-xs text-muted">Recommended after {skill.recommendedAfter.map((item) => item.title).join(", ")} (preview lesson, not yet reviewed: not locked).</p>
                  ) : null}
                  {skill.state === "needs_mentor_review" || skill.mentorReview ? <MentorReview skill={skill} onChange={onChange} /> : null}
                </li>
              ))}
              {!monthSkills.length ? <li className="text-sm text-muted">Projects and practice this month.</li> : null}
            </ul>
          </Card>
        );
      })}
    </section>
  );
}

/** B6: ask for a mentor review once a lesson's new questions run out, and see the answer. */
function MentorReview({ skill, onChange }: { skill: Skill; onChange: () => void }) {
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");
  const [message, setMessage] = useState("");
  const event = useRef(eventId());
  const noteId = useId();
  const review = skill.mentorReview;

  if (review?.status === "requested") {
    return <p className="mt-2 text-xs text-secondary">Mentor review requested on {review.requestedAt.slice(0, 10)}. You&rsquo;ll see the answer here.</p>;
  }
  if (review?.status === "demonstrated") {
    return (
      <div className="mt-2 rounded-lg bg-tint px-3 py-2 text-xs text-primary">
        <p className="font-semibold">A mentor confirmed your understanding on {review.decidedAt?.slice(0, 10)}.</p>
        {review.feedback ? <p className="mt-1 whitespace-pre-line text-secondary">{review.feedback}</p> : null}
      </div>
    );
  }
  const send = async () => {
    setState("sending");
    const result = await v1<{ requestId: number }>(`/skills/${encodeURIComponent(skill.skillId)}/mentor-review`, { method: "POST", body: { clientEventId: event.current, ...(note.trim() ? { note: note.trim() } : {}) } });
    if (result.ok) {
      onChange();
      return;
    }
    setState("error");
    setMessage(result.message);
  };
  return (
    <div className="mt-2 space-y-2 text-xs">
      {review?.status === "not_yet" ? (
        <div className="rounded-lg bg-tint px-3 py-2 text-primary">
          <p className="font-semibold">Mentor feedback ({review.decidedAt?.slice(0, 10)}): not yet.</p>
          {review.feedback ? <p className="mt-1 whitespace-pre-line text-secondary">{review.feedback}</p> : null}
        </div>
      ) : null}
      <p className="text-muted">You&rsquo;ve used all of this lesson&rsquo;s new questions. A mentor can confirm your understanding instead.</p>
      <label htmlFor={noteId} className="block font-medium text-primary">
        Note for the mentor (optional)
      </label>
      <textarea id={noteId} value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={3} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
      <p className="text-muted">The mentor sees this lesson&rsquo;s explanation from your journal, your answers summary and this note. Not your email.</p>
      <Button size="sm" variant="secondary" onClick={send} disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : review?.status === "not_yet" ? "Ask for another mentor review" : "Ask for a mentor review"}
      </Button>
      {state === "error" ? (
        <p role="alert" className="text-danger">
          {message}
        </p>
      ) : null}
    </div>
  );
}
