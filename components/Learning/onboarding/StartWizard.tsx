"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Info } from "lucide-react";
import { eventId, v1 } from "lib/learning/api/client";
import { getTrack, tracks, type Track } from "lib/learning/catalog";
import { isAssessmentReady } from "lib/learning/assessment/readiness";
import type { IssuedAssessment, PlacementHandoff, PlacementResult } from "lib/learning/assessment/types";
import type { PlanOutcome } from "lib/learning/curriculum/types";
import { browserTimeZone, isValidTimeZone, startDateBoundsIn } from "lib/learning/curriculum/dates";
import { emptyAnswers, firstIncompleteStep, previewOwnerChange, STEPS, stepErrors, stepTitles, toAssessmentProfile, withTrack, type OnboardingAnswers, type StepId } from "lib/learning/onboarding/answers";
import { startDateBounds } from "lib/learning/onboarding/schedule";
import { useSupabaseUser } from "lib/auth/useSupabaseUser";
import { Button, Dialog, ProgressBar } from "@/components/ui";
import { TrackStep } from "./TrackStep";
import { BackgroundStep, CodingStep, DurationStep, ExperienceStep, ObjectivesStep, ReviewStep, ScheduleStep } from "./ProfileSteps";
import { AssessmentRunner, post } from "./AssessmentRunner";
import { PlacementSummary } from "./PlacementSummary";
import { PlanView, type SchedulePatch } from "./PlanPreview";
import { TodayView, type TodayLoad } from "./TodayView";
import type { SessionPreview } from "lib/learning/curriculum/service.types";
import type { PlayerState } from "lib/learning/microlearning/player";

type Phase = "onboarding" | "assessment" | "result" | "plan" | "today";
type PlanState = { status: "loading" } | { status: "error"; message: string } | { status: "plan"; plan: Extract<PlanOutcome, { fits: true }>["plan"] } | { status: "no_fit"; noFit: Extract<PlanOutcome, { fits: false }>["noFit"] };

/** Start-date window in the learner's time zone (today to 90 days ahead). */
const boundsFor = (timeZone: string) => (isValidTimeZone(timeZone) ? startDateBoundsIn(timeZone) : startDateBounds(new Date()));

/** Fields that change which questions are issued: editing one discards the current assessment. */
const ASSESSMENT_FIELDS: (keyof OnboardingAnswers)[] = ["trackId", "profession", "aiExperience", "technicalExperience", "codingPreference"];

/**
 * /start: onboarding, placement check and placement summary for tracks whose
 * assessment is ready. A session-only preview: answers live in React state in
 * this tab, are cleared on reload, sign-out or account switch, and only the
 * four assessment-profile fields and the chosen options are sent to the
 * server for scoring (nothing is stored).
 */
export function StartWizard({ initialTrackSlug }: { initialTrackSlug?: string }) {
  const readyTracks = useMemo(() => tracks.filter((track) => isAssessmentReady(track.id)).sort((a, b) => a.position - b.position), []);
  const preselected = initialTrackSlug ? getTrack(initialTrackSlug) : undefined;
  const [initialZone] = useState(browserTimeZone);
  const initial = useCallback(
    (trackId: string | null) => {
      const base = emptyAnswers(null, boundsFor(initialZone).min, initialZone);
      const track = trackId ? readyTracks.find((entry) => entry.id === trackId) : undefined;
      return track ? withTrack(base, track) : base;
    },
    [initialZone, readyTracks],
  );

  const [answers, setAnswers] = useState<OnboardingAnswers>(() => initial(preselected && isAssessmentReady(preselected.id) ? preselected.id : null));
  const [unavailableTrack, setUnavailableTrack] = useState<Track | undefined>(preselected && !isAssessmentReady(preselected.id) ? preselected : undefined);
  const [stepIndex, setStepIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("onboarding");
  const [showErrors, setShowErrors] = useState(false);
  const [returnToReview, setReturnToReview] = useState(false);
  const [issued, setIssued] = useState<IssuedAssessment | null>(null);
  const [assessmentAnswers, setAssessmentAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [handoff, setHandoff] = useState<PlacementHandoff | null>(null);
  const [planState, setPlanState] = useState<PlanState | null>(null);
  const [todayLoad, setTodayLoad] = useState<TodayLoad>({ status: "loading" });
  const [playing, setPlaying] = useState(false);
  // Session progress, by script id: kept in memory only, so pausing and resuming works while this preview lasts.
  const [playerStates, setPlayerStates] = useState<Record<string, PlayerState>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);

  const track = readyTracks.find((entry) => entry.id === answers.trackId);
  const bounds = useMemo(() => boundsFor(answers.timeZone), [answers.timeZone]);
  const step: StepId = STEPS[stepIndex];
  const errors = showErrors ? stepErrors(step, answers, track, bounds) : {};
  const profile = toAssessmentProfile(answers);

  const clearAssessment = useCallback(() => {
    setIssued(null);
    setAssessmentAnswers({});
    setResult(null);
    setHandoff(null);
    setPlanState(null);
    setTodayLoad({ status: "loading" });
    setPlaying(false);
    setPlayerStates({});
  }, []);

  const reset = useCallback(() => {
    setAnswers(initial(null));
    setUnavailableTrack(undefined);
    setStepIndex(0);
    setPhase("onboarding");
    setShowErrors(false);
    setReturnToReview(false);
    clearAssessment();
  }, [clearAssessment, initial]);

  // Clear the preview when the signed-in account signs out or changes. A guest who signs in keeps their answers.
  const { userInfo, ready } = useSupabaseUser();
  const owner = useRef<string | null | undefined>(undefined);
  const userId = userInfo?.id ?? null;
  useEffect(() => {
    if (!ready) return;
    if (previewOwnerChange(owner.current, userId) === "clear") {
      reset();
      setNotice("You signed out or switched accounts, so your preview answers were cleared.");
    }
    owner.current = userId;
  }, [ready, userId, reset]);

  // Move focus to the new heading on every step or phase change (not on first load).
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [stepIndex, phase]);

  const update = (patch: Partial<OnboardingAnswers>) => {
    if (ASSESSMENT_FIELDS.some((field) => field in patch && patch[field] !== answers[field])) clearAssessment();
    setAnswers((current) => ({ ...current, ...patch }));
  };

  const chooseTrack = (next: Track) => {
    if (next.id !== answers.trackId) clearAssessment();
    setAnswers((current) => withTrack(current, next));
  };

  const goTo = (index: number) => {
    setShowErrors(false);
    setStepIndex(index);
  };

  const next = () => {
    if (Object.keys(stepErrors(step, answers, track, bounds)).length) {
      setShowErrors(true);
      return;
    }
    if (returnToReview) {
      setReturnToReview(false);
      goTo(STEPS.indexOf("review"));
      return;
    }
    goTo(Math.min(stepIndex + 1, STEPS.length - 1));
  };

  const startAssessment = () => {
    const incomplete = firstIncompleteStep(answers, track, bounds);
    if (incomplete) {
      goTo(STEPS.indexOf(incomplete));
      setShowErrors(true);
      return;
    }
    setPhase("assessment");
  };

  /** The plan request every plan route takes: the signed placement plus the schedule. The server regenerates the plan from it. */
  const planRequest = (next: OnboardingAnswers, scope: "full" | "core") =>
    handoff && profile && track
      ? {
          handoff: handoff.token,
          profile,
          plan: {
            trackId: track.id,
            roleLevel: next.roleLevel,
            objective: next.objective,
            outcomes: next.outcomes,
            durationMonths: next.durationMonths,
            sessionMinutes: next.sessionMinutes,
            studyDays: next.studyDays,
            startDate: next.startDate,
            timeZone: next.timeZone,
            scope,
          },
        }
      : null;
  const currentScope = planState?.status === "plan" ? planState.plan.scope : "full";

  /** Generates the plan on the server from the signed placement and the (possibly revised) schedule. */
  const generate = async (patch: Partial<SchedulePatch> = {}, scope: "full" | "core" = "full") => {
    const next = { ...answers, ...patch };
    if (Object.keys(patch).length) setAnswers(next);
    setPhase("plan");
    setPlaying(false);
    const body = planRequest(next, scope);
    if (!body) {
      setPlanState({ status: "error", message: "Your placement result is missing. Please retake the placement check." });
      return;
    }
    setPlanState({ status: "loading" });
    const response = await post<PlanOutcome>("/api/plans/preview", body);
    if (!response.ok) setPlanState({ status: "error", message: response.message });
    else if (response.data.fits) setPlanState({ status: "plan", plan: response.data.plan });
    else setPlanState({ status: "no_fit", noFit: response.data.noFit });
  };

  /** Today's session (or another date's), assembled on the server from the same plan request. */
  const openToday = async (date: string | null = null) => {
    setPhase("today");
    setPlaying(false);
    const body = planRequest(answers, currentScope);
    if (!body) {
      setTodayLoad({ status: "error", message: "Your placement result is missing. Please retake the placement check." });
      return;
    }
    setTodayLoad({ status: "loading" });
    const response = await post<SessionPreview>("/api/sessions/preview", { ...body, date });
    setTodayLoad(response.ok ? { status: "ready", data: response.data } : { status: "error", message: response.message });
  };

  /** Part B: saves the plan on screen to the signed-in learner's account (idempotent per attempt). */
  const saveKey = useRef<string | null>(null);
  const savePlan = async (learningGoal: string | null) => {
    const body = planRequest(answers, currentScope);
    if (!body) return { status: "error" as const, message: "Your placement result is missing. Please retake the placement check." };
    saveKey.current ??= eventId();
    const response = await v1<{ planId: string }>("/plan", { method: "POST", body: { clientEventId: saveKey.current, ...body, ...(learningGoal ? { learningGoal } : {}) } });
    if (response.ok) return { status: "saved" as const };
    saveKey.current = null;
    if (response.code === "NOT_READY") return { status: "not_ready" as const };
    return { status: "error" as const, message: response.message };
  };

  /** Downloads the PDF roadmap of the plan on screen. Returns an error message, or null. */
  const downloadPdf = async (): Promise<string | null> => {
    const body = planRequest(answers, currentScope);
    if (!body) return "Your placement result is missing. Please retake the placement check.";
    try {
      const response = await fetch("/api/plans/roadmap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) {
        const json = (await response.json().catch(() => null)) as { message?: string } | null;
        return json?.message ?? "We couldn't create the PDF. Please try again.";
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "slavo-roadmap.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      return null;
    } catch {
      return "We couldn't create the PDF. Check your connection and try again.";
    }
  };

  const heading =
    phase === "today" ? "Today" : phase === "plan" ? "Your learning plan" : phase === "result" ? "Your placement" : phase === "assessment" ? "Knowledge assessment" : stepTitles[step];

  return (
    <div className="py-8 sm:py-12">
      <div role="note" className="flex flex-col gap-2 rounded-xl bg-tint px-4 py-3 text-sm text-primary sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p className="flex flex-1 gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>
            <span className="font-semibold">Unsaved preview.</span> Your answers stay in this browser tab and aren&rsquo;t saved. Reloading, signing out or switching accounts
            clears them.
          </span>
        </p>
        <Button variant="ghost" size="sm" className="self-start sm:shrink-0 sm:self-center" onClick={() => setConfirmOpen(true)}>
          Start over
        </Button>
      </div>

      {notice ? (
        <p role="status" className="mt-4 rounded-xl border border-border bg-white px-4 py-3 text-sm text-primary">
          {notice}
        </p>
      ) : null}

      <div className="mt-8">
        {phase === "onboarding" ? (
          <div>
            <p className="text-sm font-medium text-secondary">
              Step {stepIndex + 1} of {STEPS.length}
              {track ? ` · ${track.name}` : ""}
            </p>
            <ProgressBar className="mt-2" label={`Step ${stepIndex + 1} of ${STEPS.length}`} value={stepIndex + 1} max={STEPS.length} />
          </div>
        ) : null}
        <h1 ref={headingRef} tabIndex={-1} className="mt-6 font-serif text-3xl text-primary focus:outline-none sm:text-4xl">
          {heading}
        </h1>
      </div>

      <div className="mt-8">
        {phase === "onboarding" ? (
          <>
            {step === "track" ? (
              <TrackStep
                readyTracks={readyTracks}
                selectedTrackId={answers.trackId}
                unavailableTrack={unavailableTrack}
                error={errors.trackId}
                onSelect={chooseTrack}
                onRecommendationAccepted={(chosen, prefill) => {
                  chooseTrack(chosen);
                  update(prefill);
                }}
              />
            ) : null}
            {track && step !== "track" ? (
              <>
                {step === "background" ? <BackgroundStep answers={answers} track={track} errors={errors} update={update} /> : null}
                {step === "objectives" ? <ObjectivesStep answers={answers} track={track} errors={errors} update={update} /> : null}
                {step === "experience" ? <ExperienceStep answers={answers} track={track} errors={errors} update={update} /> : null}
                {step === "coding" ? <CodingStep answers={answers} track={track} errors={errors} update={update} /> : null}
                {step === "duration" ? <DurationStep answers={answers} track={track} errors={errors} update={update} /> : null}
                {step === "schedule" ? <ScheduleStep answers={answers} track={track} errors={errors} update={update} bounds={bounds} /> : null}
                {step === "review" ? (
                  <ReviewStep
                    answers={answers}
                    track={track}
                    onEdit={(target) => {
                      setReturnToReview(target !== "review");
                      goTo(STEPS.indexOf(target));
                    }}
                  />
                ) : null}
              </>
            ) : null}

            {showErrors && Object.keys(errors).length ? (
              <p role="alert" className="mt-6 text-sm font-medium text-danger">
                Please answer the highlighted questions to continue.
              </p>
            ) : null}

            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
              {stepIndex > 0 ? (
                <Button variant="secondary" onClick={() => goTo(stepIndex - 1)}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              {step === "review" ? (
                <Button variant="accent" size="lg" onClick={startAssessment}>
                  Continue to the knowledge assessment
                </Button>
              ) : (
                <Button variant="primary" size="lg" onClick={next}>
                  {returnToReview ? "Save and return to review" : "Continue"}
                </Button>
              )}
            </div>
          </>
        ) : null}

        {phase === "assessment" && track && profile ? (
          <AssessmentRunner
            track={track}
            profile={profile}
            issued={issued}
            answers={assessmentAnswers}
            onIssued={setIssued}
            onAnswer={(itemId, optionId) => setAssessmentAnswers((current) => ({ ...current, [itemId]: optionId }))}
            onComplete={(placement, signed) => {
              setResult(placement);
              setHandoff(signed);
              setPlanState(null);
              setPhase("result");
            }}
            onBackToReview={() => {
              setPhase("onboarding");
              goTo(STEPS.indexOf("review"));
            }}
          />
        ) : null}

        {phase === "result" && track && result ? (
          <PlacementSummary
            result={result}
            track={track}
            answers={answers}
            onRetake={() => {
              clearAssessment();
              setPhase("assessment");
            }}
            onStartOver={() => setConfirmOpen(true)}
            onGenerate={() => generate()}
          />
        ) : null}

        {phase === "plan" && track && planState ? (
          <PlanView
            track={track}
            answers={answers}
            bounds={boundsFor}
            state={planState}
            onRegenerate={(patch, scope) => generate(patch, scope)}
            onOpenToday={() => openToday(null)}
            onDownloadPdf={downloadPdf}
            onBackToPlacement={() => setPhase("result")}
            onRetake={() => {
              clearAssessment();
              setPhase("assessment");
            }}
            onStartOver={() => setConfirmOpen(true)}
            onSave={userId ? savePlan : undefined}
          />
        ) : null}

        {phase === "today" ? (
          <TodayView
            load={todayLoad}
            playing={playing}
            playerStates={playerStates}
            onPlayerState={(next) => setPlayerStates((current) => ({ ...current, [next.scriptId]: next }))}
            onPlay={setPlaying}
            onDate={(date) => openToday(date)}
            onBackToPlan={() => {
              setPlaying(false);
              setPhase("plan");
            }}
          />
        ) : null}
      </div>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Start over?"
        description="This clears your answers, your placement result and any plan in this tab."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Keep my answers
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                reset();
                setNotice(null);
                setConfirmOpen(false);
              }}
            >
              Start over
            </Button>
          </>
        }
      />
    </div>
  );
}
