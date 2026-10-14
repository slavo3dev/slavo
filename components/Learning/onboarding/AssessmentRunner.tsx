"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Track } from "lib/learning/catalog";
import type { AssessmentApiResult, AssessmentProfile, IssuedAssessment, PlacementHandoff, PlacementResult, ScoredAssessment } from "lib/learning/assessment/types";
import { Button, LoadingStatus, ProgressBar, RadioGroup, Skeleton } from "@/components/ui";

interface AssessmentRunnerProps {
  track: Track;
  profile: AssessmentProfile;
  /** Keeps the issued questions and answers when the learner goes back to the review step and returns. */
  issued: IssuedAssessment | null;
  answers: Record<string, string>;
  onIssued: (issued: IssuedAssessment) => void;
  onAnswer: (itemId: string, optionId: string) => void;
  onComplete: (result: PlacementResult, handoff: PlacementHandoff) => void;
  onBackToReview: () => void;
}

export async function post<T>(url: string, body: unknown): Promise<AssessmentApiResult<T>> {
  try {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    const json = (await response.json()) as AssessmentApiResult<T>;
    return json && typeof json === "object" && "ok" in json ? json : { ok: false, code: "INVALID_INPUT", message: "Unexpected response." };
  } catch {
    return { ok: false, code: "INVALID_INPUT", message: "We couldn't reach the server. Check your connection and try again." };
  }
}

export function AssessmentRunner({ track, profile, issued, answers, onIssued, onAnswer, onComplete, onBackToReview }: AssessmentRunnerProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!issued);
  const [submitting, setSubmitting] = useState(false);
  const [index, setIndex] = useState(0);
  const [unanswered, setUnanswered] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const requested = useRef(false);

  const issue = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await post<IssuedAssessment>("/api/assessments/issue", { trackId: track.id, profile });
    setLoading(false);
    if (result.ok) onIssued(result.data);
    else setError(result.message);
  }, [track.id, profile, onIssued]);

  useEffect(() => {
    if (issued || requested.current) return;
    requested.current = true;
    void issue();
  }, [issued, issue]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [index, issued]);

  if (loading) {
    return (
      <div className="space-y-4">
        <LoadingStatus label="Preparing your placement questions" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!issued) {
    return (
      <div role="alert" className="space-y-4 rounded-2xl border border-danger bg-white p-6">
        <p className="font-semibold text-primary">The placement check couldn&rsquo;t start.</p>
        <p className="text-sm text-secondary">{error}</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" onClick={() => void issue()}>
            Try again
          </Button>
          <Button variant="secondary" onClick={onBackToReview}>
            Back to your answers
          </Button>
        </div>
      </div>
    );
  }

  const items = issued.items;
  const item = items[Math.min(index, items.length - 1)];
  const chosen = answers[item.id];
  const isLast = index === items.length - 1;

  const submit = async () => {
    if (items.some((entry) => !answers[entry.id])) {
      setIndex(items.findIndex((entry) => !answers[entry.id]));
      setUnanswered(true);
      return;
    }
    setSubmitting(true);
    setError(null);
    const result = await post<ScoredAssessment>("/api/assessments/score", {
      trackId: issued.trackId,
      blueprintVersion: issued.blueprintVersion,
      bankVersion: issued.bankVersion,
      seed: issued.seed,
      profile,
      answers: items.map((entry) => ({ itemId: entry.id, optionId: answers[entry.id] })),
    });
    setSubmitting(false);
    if (result.ok) onComplete(result.data.placement, result.data.handoff);
    else setError(result.message);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-secondary">
          {track.name} placement check · Question {index + 1} of {items.length}
        </p>
        <ProgressBar className="mt-2" label={`Question ${index + 1} of ${items.length}`} value={index + 1} max={items.length} />
      </div>
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold leading-8 text-primary focus:outline-none">
        {item.prompt}
      </h2>
      <RadioGroup
        key={item.id}
        name={`question-${item.id}`}
        legend={<span className="sr-only">{item.prompt}</span>}
        value={chosen}
        error={unanswered && !chosen ? "Choose an answer to continue." : undefined}
        onChange={(value) => {
          onAnswer(item.id, value);
          setUnanswered(false);
        }}
        options={item.options.map((option) => ({ value: option.id, label: option.label }))}
      />
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
        <Button variant="secondary" onClick={() => (index === 0 ? onBackToReview() : setIndex(index - 1))}>
          {index === 0 ? "Back to your answers" : "Back"}
        </Button>
        {isLast ? (
          <Button variant="accent" disabled={submitting} onClick={() => void submit()}>
            {submitting ? "Checking your answers…" : "See my placement"}
          </Button>
        ) : (
          <Button
            variant="primary"
            onClick={() => {
              if (!chosen) {
                setUnanswered(true);
                return;
              }
              setIndex(index + 1);
            }}
          >
            Next question
          </Button>
        )}
      </div>
      <p className="text-xs text-muted">No time limit. There&rsquo;s no penalty for a wrong answer: it just means your plan teaches that topic.</p>
    </div>
  );
}
