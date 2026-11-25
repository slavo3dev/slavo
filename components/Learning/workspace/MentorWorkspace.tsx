"use client";

import { useId, useState } from "react";
import type { MentorQueueItem, MentorQueueResponse } from "lib/learning/api/contracts";
import { v1 } from "lib/learning/api/client";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { useV1 } from "./useV1";

const ORDER = ["what", "how", "problem", "learned"];
const PROMPTS: Record<string, string> = { what: "What they did", how: "How they checked it", problem: "The problem it solves", learned: "What they learned" };

/**
 * Mentor reviews (B6): owner-only. Open requests from learners whose unseen recall questions ran
 * out, with the explanation they shared. The database decides who is a mentor; for anyone else
 * the list answers "not found" and this page says it isn't available.
 */
export function MentorWorkspace() {
  const { load, reload } = useV1<MentorQueueResponse>("/api/v1/mentor/reviews");
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 lg:py-12">
      <PageHeader eyebrow="Mentor" title="Mentor reviews" description="Learners who used all of a lesson's new questions ask a mentor to confirm their understanding. Each decision is recorded with your account and the time, and the learner sees your feedback." />
      {load.status === "loading" ? <p className="text-sm text-secondary">Loading requests…</p> : null}
      {load.status === "no_plan" ? (
        <Card>
          <p className="text-sm text-primary">This page isn&rsquo;t available for your account.</p>
        </Card>
      ) : null}
      {load.status === "not_ready" ? (
        <Card>
          <p className="text-sm text-primary">Saved learning isn&rsquo;t switched on yet, so there are no requests.</p>
        </Card>
      ) : null}
      {load.status === "error" ? (
        <Card>
          <p role="alert" className="text-sm text-danger">
            {load.message}
          </p>
        </Card>
      ) : null}
      {load.status === "ready" ? (
        load.data.requests.length ? (
          <ul className="m-0 list-none p-0 space-y-4">
            {load.data.requests.map((item) => (
              <li key={item.requestId}>
                <Request item={item} onDecided={reload} />
              </li>
            ))}
          </ul>
        ) : (
          <Card>
            <p className="text-sm text-primary">No open requests.</p>
          </Card>
        )
      ) : null}
    </div>
  );
}

function Request({ item, onDecided }: { item: MentorQueueItem; onDecided: () => void }) {
  const [feedback, setFeedback] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");
  const [message, setMessage] = useState("");
  const feedbackId = useId();
  const headingId = useId();
  const decide = async (decision: "demonstrated" | "not_yet") => {
    setState("sending");
    const result = await v1(`/api/v1/mentor/reviews/${item.requestId}`, { method: "POST", body: { decision, feedback } });
    if (result.ok) {
      onDecided();
      return;
    }
    setState("error");
    setMessage(result.message);
  };
  return (
    <Card as="section" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-lg font-semibold text-primary">
          {item.skillTitle}
        </h2>
        <Badge tone="outline">Requested {item.requestedAt.slice(0, 10)}</Badge>
      </div>
      <p className="mt-1 text-sm text-secondary">
        {item.learner} · lesson: {item.lessonTitle} · {item.attempts} mastery {item.attempts === 1 ? "attempt" : "attempts"} · {item.correct} of {item.answered} recall answers right
      </p>
      {item.note ? (
        <div className="mt-3">
          <h3 className="text-sm font-semibold text-primary">Their note</h3>
          <p className="mt-1 whitespace-pre-line text-sm text-secondary">{item.note}</p>
        </div>
      ) : null}
      <div className="mt-3">
        <h3 className="text-sm font-semibold text-primary">Their explanation of their work</h3>
        {item.explanation ? (
          <dl className="mt-1 space-y-2 text-sm">
            {Object.entries(item.explanation)
              .sort(([a], [b]) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99))
              .map(([key, text]) => (
              <div key={key}>
                <dt className="font-medium text-primary">{PROMPTS[key] ?? key}</dt>
                <dd className="whitespace-pre-line text-secondary">{text}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-1 text-sm text-muted">No explanation saved for this lesson.</p>
        )}
      </div>
      {item.previous.length ? (
        <div className="mt-3">
          <h3 className="text-sm font-semibold text-primary">Earlier decisions</h3>
          <ul className="mt-1 space-y-1 text-sm text-secondary">
            {item.previous.map((entry) => (
              <li key={entry.decidedAt}>
                {entry.decidedAt.slice(0, 10)}: {entry.decision === "demonstrated" ? "demonstrated" : "not yet"}. {entry.feedback}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {item.ownRequest ? (
        <p className="mt-4 text-sm text-muted">This is your own request: another mentor has to decide it.</p>
      ) : (
        <div className="mt-4 space-y-2">
          <label htmlFor={feedbackId} className="block text-sm font-medium text-primary">
            Feedback for the learner (required)
          </label>
          <textarea id={feedbackId} value={feedback} onChange={(event) => setFeedback(event.target.value)} maxLength={2000} rows={4} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
          <div className="flex flex-wrap gap-3">
            <Button variant="accent" onClick={() => decide("demonstrated")} disabled={state === "sending" || !feedback.trim()}>
              Understanding demonstrated
            </Button>
            <Button variant="secondary" onClick={() => decide("not_yet")} disabled={state === "sending" || !feedback.trim()}>
              Not yet
            </Button>
          </div>
          {state === "error" ? (
            <p role="alert" className="text-sm text-danger">
              {message}
            </p>
          ) : null}
        </div>
      )}
    </Card>
  );
}
