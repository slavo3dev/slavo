import clsx from "clsx";

/**
 * Loading placeholder. Hidden from assistive technology; pair it with a
 * visually hidden status text (see `LoadingStatus`). The pulse is functional
 * feedback and stops when the user prefers reduced motion.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={clsx("rounded-lg bg-subtle motion-safe:animate-pulse", className)} />;
}

export function LoadingStatus({ label = "Loading" }: { label?: string }) {
  return (
    <p role="status" className="sr-only">
      {label}
    </p>
  );
}
