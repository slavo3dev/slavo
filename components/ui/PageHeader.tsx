import clsx from "clsx";
import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Editorial headlines use DM Serif Display; workspace pages use Geist. */
  serif?: boolean;
  /** Breadcrumb or back link above the eyebrow. */
  breadcrumb?: ReactNode;
  className?: string;
}

/** The page's single <h1>, with an optional eyebrow, description and actions. */
export function PageHeader({ eyebrow, title, description, actions, serif = false, breadcrumb, className }: PageHeaderProps) {
  return (
    <header className={clsx("max-w-3xl", className)}>
      {breadcrumb ? <div className="mb-6 text-sm">{breadcrumb}</div> : null}
      {eyebrow ? (
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-accent">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
          {eyebrow}
        </p>
      ) : null}
      <h1 className={clsx("mt-3 text-primary", serif ? "font-serif text-4xl leading-tight sm:text-5xl" : "text-3xl font-semibold tracking-tight sm:text-4xl")}>
        {title}
      </h1>
      {description ? <div className="mt-4 text-lg leading-8 text-secondary">{description}</div> : null}
      {actions ? <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
