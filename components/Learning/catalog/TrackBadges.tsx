import { availabilityLabel, codingLabel, type Track } from "lib/learning/catalog";
import { Badge, type BadgeTone } from "@/components/ui";

const availabilityTone: Record<Track["availability"]["status"], BadgeTone> = {
  available: "success",
  preview: "accent",
  planned: "outline",
};

export function AvailabilityBadge({ track }: { track: Track }) {
  return <Badge tone={availabilityTone[track.availability.status]}>{availabilityLabel[track.availability.status]}</Badge>;
}

export function CodingBadge({ track }: { track: Track }) {
  return <Badge tone="neutral">{codingLabel[track.coding.level]}</Badge>;
}

export function levelLabel(track: Track): string {
  const { beginner, intermediate } = track.levels;
  if (beginner && intermediate) return "Beginner to intermediate";
  return beginner ? "Beginner" : "Intermediate";
}

export function durationLabel(track: Track): string {
  const months = track.durationsMonths;
  return `${months.join(", ").replace(/, (\d+)$/, " or $1")} months`;
}
