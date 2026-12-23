"use client";

import { useState } from "react";
import Link from "next/link";
import { Info, Lightbulb } from "lucide-react";
import { availabilityLabel, professions, type ProfessionId, type Track } from "lib/learning/catalog";
import { recommendTrack, type Recommendation } from "lib/learning/catalog/recommend";
import { assessmentReadinessLabel } from "lib/learning/assessment/readiness";
import { careerObjectives, codingPreferences, isOneOf, CAREER_OBJECTIVES, CODING_PREFERENCES, type CareerObjective, type CodingPreference } from "lib/learning/onboarding/options";
import { Badge, Button, Card, RadioGroup, Select } from "@/components/ui";

interface TrackStepProps {
  readyTracks: Track[];
  selectedTrackId: string | null;
  /** A ?track= slug whose placement check isn't ready. */
  unavailableTrack?: Track;
  error?: string;
  onSelect: (track: Track) => void;
  /** Called when the learner accepts a recommendation: also pre-fills these answers. */
  onRecommendationAccepted: (track: Track, prefill: { profession: ProfessionId; objective: CareerObjective; codingPreference: CodingPreference }) => void;
}

const professionOptions = professions.map((profession) => ({ value: profession.id, label: profession.label }));
const PROFESSION_IDS = professions.map((profession) => profession.id);

export function TrackStep({ readyTracks, selectedTrackId, unavailableTrack, error, onSelect, onRecommendationAccepted }: TrackStepProps) {
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <div className="space-y-8">
      {unavailableTrack ? (
        <Card tone="highlight" as="section" aria-labelledby="unavailable-heading">
          <div className="flex gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <div>
              <h2 id="unavailable-heading" className="text-base font-semibold text-primary">
                The placement check for {unavailableTrack.name} isn&rsquo;t ready yet
              </h2>
              <p className="mt-1 text-sm text-secondary">
                {unavailableTrack.name}: {availabilityLabel[unavailableTrack.availability.status].toLowerCase()}. {unavailableTrack.availability.note} You can take one of the
                placement checks below, or{" "}
                <Link href={`/tracks/${unavailableTrack.slug}`} className="font-semibold text-accent">
                  go back to {unavailableTrack.name}
                </Link>
                .
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      <RadioGroup
        name="track"
        legend="Which track do you want a placement check for?"
        hint="Placement checks are ready for these tracks. More tracks are coming."
        value={selectedTrackId ?? undefined}
        error={error}
        onChange={(value) => {
          const track = readyTracks.find((entry) => entry.id === value);
          if (track) onSelect(track);
        }}
        options={readyTracks.map((track) => ({
          value: track.id,
          label: track.name,
          description: (
            <>
              {track.summary}
              <span className="mt-2 flex flex-wrap gap-2">
                <Badge tone="accent">{assessmentReadinessLabel.ready}</Badge>
                <Badge tone="outline">Curriculum: {availabilityLabel[track.availability.status].toLowerCase()}</Badge>
              </span>
            </>
          ),
        }))}
      />

      <div className="rounded-2xl border border-border bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-accent" aria-hidden="true" />
            <p className="text-sm font-semibold text-primary">Not sure which track fits?</p>
          </div>
          <Button variant="secondary" size="sm" aria-expanded={helpOpen} aria-controls="help-me-choose" onClick={() => setHelpOpen((open) => !open)}>
            {helpOpen ? "Hide help" : "Help me choose"}
          </Button>
        </div>
        {helpOpen ? (
          <div id="help-me-choose" className="mt-5">
            <HelpMeChoose readyTrackIds={readyTracks.map((track) => track.id)} onAccept={onRecommendationAccepted} />
          </div>
        ) : null}
      </div>

      <p className="text-sm text-secondary">
        Looking for another track?{" "}
        <Link href="/academies" className="font-semibold text-accent">
          Browse all academies and tracks
        </Link>
        .
      </p>
    </div>
  );
}

function HelpMeChoose({
  readyTrackIds,
  onAccept,
}: {
  readyTrackIds: string[];
  onAccept: TrackStepProps["onRecommendationAccepted"];
}) {
  const [objective, setObjective] = useState<CareerObjective | "">("");
  const [codingPreference, setCodingPreference] = useState<CodingPreference | "">("");
  const [profession, setProfession] = useState<ProfessionId | "">("");
  const [missing, setMissing] = useState(false);
  const [result, setResult] = useState<Recommendation | null>(null);

  const inputs = objective && codingPreference && profession ? { objective, codingPreference, profession } : null;

  return (
    <div className="space-y-5">
      <p className="text-sm text-secondary">Answer three questions and we&rsquo;ll suggest the track that fits best.</p>
      <Select
        id="hmc-objective"
        label="What's your main goal?"
        placeholder="Choose a goal"
        value={objective}
        onChange={(event) => {
          setObjective(isOneOf(CAREER_OBJECTIVES, event.target.value) ? event.target.value : "");
          setResult(null);
        }}
        options={careerObjectives.map((option) => ({ value: option.value, label: option.label }))}
      />
      <Select
        id="hmc-profession"
        label="Which profession is closest to yours?"
        placeholder="Choose a profession"
        value={profession}
        onChange={(event) => {
          setProfession(isOneOf(PROFESSION_IDS, event.target.value) ? event.target.value : "");
          setResult(null);
        }}
        options={professionOptions}
      />
      <RadioGroup
        name="hmc-coding"
        legend="How do you feel about code?"
        inline
        value={codingPreference || undefined}
        onChange={(value) => {
          setCodingPreference(isOneOf(CODING_PREFERENCES, value) ? value : "");
          setResult(null);
        }}
        options={codingPreferences.map((option) => ({ value: option.value, label: option.label }))}
      />
      {missing && !inputs ? (
        <p className="text-sm font-medium text-danger" role="alert">
          Answer all three questions to get a recommendation.
        </p>
      ) : null}
      <Button
        variant="primary"
        onClick={() => {
          setMissing(!inputs);
          setResult(inputs ? recommendTrack(inputs) : null);
        }}
      >
        Recommend a track
      </Button>

      <div aria-live="polite">
        {result && inputs ? (
          <Card as="section" aria-labelledby="recommendation-heading" className="mt-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Recommended for you</p>
            <h3 id="recommendation-heading" className="mt-1 text-lg font-semibold text-primary">
              {result.track.name}
            </h3>
            <p className="mt-2 text-sm text-secondary">{result.reason}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone={result.assessmentReady ? "accent" : "outline"}>{assessmentReadinessLabel[result.assessmentReady ? "ready" : "planned"]}</Badge>
              <Badge tone="outline">Curriculum: {availabilityLabel[result.track.availability.status].toLowerCase()}</Badge>
            </div>
            {result.assessmentReady ? (
              <div className="mt-4">
                <Button variant="accent" onClick={() => onAccept(result.track, inputs)}>
                  Use {result.track.name}
                </Button>
              </div>
            ) : (
              <div className="mt-4 space-y-4 text-sm text-secondary">
                <p>
                  {result.track.name} is coming soon, and its placement check isn&rsquo;t ready yet. {result.track.availability.note}{" "}
                  <Link href={`/tracks/${result.track.slug}`} className="font-semibold text-accent">
                    See {result.track.name}
                  </Link>
                  .
                </p>
                {result.alternatives.length ? (
                  <div>
                    <p className="font-semibold text-primary">Related placement checks you can take now:</p>
                    <ul className="m-0 mt-2 list-none space-y-3 p-0">
                      {result.alternatives
                        .filter((alternative) => readyTrackIds.includes(alternative.track.id))
                        .map((alternative) => (
                          <li key={alternative.track.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-subtle p-3">
                            <span>
                              <span className="block font-semibold text-primary">{alternative.track.name}</span>
                              <span className="block">{alternative.why}</span>
                            </span>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => onAccept(alternative.track, inputs)}
                            >
                              Use {alternative.track.name}
                            </Button>
                          </li>
                        ))}
                    </ul>
                  </div>
                ) : (
                  <p>There&rsquo;s no related placement check yet. You can subscribe on the track page to hear when it opens.</p>
                )}
              </div>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
