import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Track } from "lib/learning/catalog";
import { CatalogIconMark } from "./icons";
import { AvailabilityBadge, CodingBadge, levelLabel } from "./TrackBadges";

/** Track card: the whole card links to the track page. */
export function TrackCard({ track, showOutcomes = false }: { track: Track; showOutcomes?: boolean }) {
  const featured = track.availability.status !== "planned";
  return (
    <Link
      href={`/tracks/${track.slug}`}
      className={`group flex h-full flex-col rounded-2xl border p-6 shadow-sm transition-colors hover:border-accent hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2 ${
        featured ? "border-accent bg-tint" : "border-border bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <CatalogIconMark name={track.icon} />
        <div className="flex flex-wrap justify-end gap-2">
          <AvailabilityBadge track={track} />
          <CodingBadge track={track} />
        </div>
      </div>
      <h3 className="mt-5 text-lg font-semibold text-primary">{track.name}</h3>
      <p className="mt-2 text-sm leading-6 text-secondary">{track.summary}</p>
      {showOutcomes ? (
        <ul className="m-0 mt-4 list-none space-y-1.5 p-0 text-sm text-secondary">
          {track.outcomes.slice(0, 2).map((outcome) => (
            <li key={outcome} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              {outcome}
            </li>
          ))}
        </ul>
      ) : null}
      {showOutcomes && track.exampleProjects[0] ? (
        <p className="mt-4 text-sm text-secondary">
          <span className="font-semibold text-primary">Example project: </span>
          {track.exampleProjects[0].title}
        </p>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-3 pt-6 text-sm">
        <span className="text-muted">{levelLabel(track)}</span>
        <span className="inline-flex items-center gap-1 font-semibold text-accent">
          View track
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
