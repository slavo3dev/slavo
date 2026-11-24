"use client";

import type { ReactNode } from "react";
import { ButtonLink, EmptyState, LoadingStatus, Skeleton } from "@/components/ui";
import type { Load } from "./useV1";

/** Loading, "no plan yet", "saving not switched on" and error states shared by workspace pages. */
export function LoadGate<T>({ load, label, children }: { load: Load<T>; label: string; children: (data: T) => ReactNode }) {
  if (load.status === "loading") {
    return (
      <div className="space-y-4">
        <LoadingStatus label={`Loading ${label}`} />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  if (load.status === "not_ready") {
    return (
      <EmptyState
        title="Saved progress isn't switched on yet"
        description="Your plan and sessions can't be saved to your account yet. You can still build a plan and try today's session as an unsaved preview."
        action={<ButtonLink href="/start" variant="accent">Build a plan preview</ButtonLink>}
      />
    );
  }
  if (load.status === "no_plan") {
    return (
      <EmptyState
        title="You don't have a saved plan yet"
        description="Take the short placement check and build your plan. When you save it, your sessions, progress and journal appear here."
        action={<ButtonLink href="/start" variant="accent">Build my plan</ButtonLink>}
      />
    );
  }
  if (load.status === "error") {
    return (
      <p role="alert" className="rounded-xl border border-border bg-white px-4 py-3 text-sm text-danger">
        {load.message}
      </p>
    );
  }
  return <>{children(load.data)}</>;
}
