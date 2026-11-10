import {
  BadgeCheck,
  BarChart3,
  Blocks,
  Bot,
  Braces,
  Briefcase,
  Calculator,
  Clapperboard,
  Code2,
  FileCode2,
  Gauge,
  Globe2,
  GraduationCap,
  Handshake,
  KanbanSquare,
  Laptop,
  Megaphone,
  Plane,
  Rocket,
  Sparkles,
  Store,
  Users,
  Workflow,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CatalogIcon } from "lib/learning/catalog";

const icons: Record<CatalogIcon, LucideIcon> = {
  BadgeCheck,
  BarChart3,
  Blocks,
  Bot,
  Braces,
  Briefcase,
  Calculator,
  Clapperboard,
  Code2,
  FileCode2,
  Gauge,
  Globe2,
  GraduationCap,
  Handshake,
  KanbanSquare,
  Laptop,
  Megaphone,
  Plane,
  Rocket,
  Sparkles,
  Store,
  Users,
  Workflow,
  Zap,
};

/** One icon per academy or track, always in the single accent hue (no per-academy colors). */
export function CatalogIconMark({ name, size = "md" }: { name: CatalogIcon; size?: "md" | "lg" }) {
  const Icon = icons[name];
  const box = size === "lg" ? "h-12 w-12" : "h-10 w-10";
  const glyph = size === "lg" ? "h-6 w-6" : "h-5 w-5";
  return (
    <span className={`flex ${box} shrink-0 items-center justify-center rounded-xl bg-tint text-accent`} aria-hidden="true">
      <Icon className={glyph} />
    </span>
  );
}
