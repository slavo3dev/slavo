import clsx from "clsx";
import type { HTMLAttributes } from "react";

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "article" | "section" | "li" | "aside";
  /** `highlight` marks the one featured item in a group (accent border on tint). */
  tone?: "default" | "highlight" | "dark";
  padding?: "sm" | "md" | "lg";
  interactive?: boolean;
};

const tones = {
  default: "border border-border bg-white text-primary",
  highlight: "border border-accent bg-tint text-primary",
  dark: "bg-primary text-white",
};
const paddings = { sm: "p-4", md: "p-6", lg: "p-8" };

export function Card({ as: Tag = "div", tone = "default", padding = "md", interactive = false, className, ...rest }: CardProps) {
  return (
    <Tag
      className={clsx("rounded-2xl shadow-sm", tones[tone], paddings[padding], interactive && "transition-colors hover:border-accent", className)}
      {...rest}
    />
  );
}
