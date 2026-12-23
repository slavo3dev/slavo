import clsx from "clsx";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** What to show when there is nothing yet, and what to do next. */
export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={clsx("rounded-2xl border border-dashed border-border bg-white px-6 py-10 text-center", className)}>
      {icon ? (
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-tint text-accent" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <p className="text-base font-semibold text-primary">{title}</p>
      {description ? <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-secondary">{description}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
