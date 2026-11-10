import clsx from "clsx";
import type { HTMLAttributes } from "react";

export type BadgeTone = "neutral" | "accent" | "success" | "danger" | "outline" | "inverse";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-subtle text-secondary",
  accent: "bg-tint text-accent",
  success: "bg-subtle text-success",
  danger: "bg-subtle text-danger",
  outline: "border border-border bg-white text-secondary",
  inverse: "bg-charcoal text-white",
};

/** A short status label. Meaning is always carried by the text, never by color alone. */
export function Badge({ tone = "neutral", className, ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={clsx("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-none", tones[tone], className)}
      {...rest}
    />
  );
}
