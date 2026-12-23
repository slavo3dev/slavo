import Link from "next/link";
import clsx from "clsx";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "inverse";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white hover:bg-accent",
  accent: "bg-accent text-white hover:bg-primary",
  secondary: "border border-border bg-white text-primary hover:border-primary",
  ghost: "text-secondary hover:bg-subtle hover:text-primary",
  inverse: "bg-white text-primary hover:bg-tint focus-visible:ring-glow focus-visible:ring-offset-primary",
};

const sizes: Record<ButtonSize, string> = {
  sm: "px-3.5 py-1.5 text-sm",
  md: "px-5 py-2.5 text-sm",
  lg: "px-6 py-3 text-base",
};

export function buttonClasses({ variant = "primary", size = "md", className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return clsx(base, variants[variant], sizes[size], className);
}

type Common = { variant?: ButtonVariant; size?: ButtonSize; children: ReactNode; className?: string };

export type ButtonProps = Common & ButtonHTMLAttributes<HTMLButtonElement>;

/** A button. Defaults to `type="button"` so it never submits a form by accident. */
export function Button({ variant, size, className, type = "button", children, ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClasses({ variant, size, className })} {...rest}>
      {children}
    </button>
  );
}

export type ButtonLinkProps = Common & { href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">;

/** A link styled as a button. Internal paths use next/link; others open as plain anchors. */
export function ButtonLink({ variant, size, className, href, children, ...rest }: ButtonLinkProps) {
  const classes = buttonClasses({ variant, size, className });
  if (href.startsWith("/") && !href.startsWith("//")) {
    return (
      <Link href={href} className={classes} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={classes} rel="noreferrer" {...rest}>
      {children}
    </a>
  );
}
