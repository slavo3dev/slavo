"use client";

import type { ActivePlanResponse, ReviewItem } from "lib/learning/api/contracts";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { LoadGate } from "./WorkspaceStates";
import { useV1 } from "./useV1";

/**
 * Review: spaced reviews on the 1, 3, 7, 14 and 30-day ladder. Reviews are answered at the
 * start of each session (recall first), so this page shows what's due and what's next.
 */
export function ReviewWorkspace() {
  const plan = useV1<ActivePlanResponse>("/plan");
  const reviews = useV1<{ reviews: ReviewItem[] }>("/reviews");
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 lg:py-12">
      <PageHeader eyebrow="Your workspace" title="Review" description="Reviews come back after 1, 3, 7, 14 and 30 days, counted from when you actually studied. Recall them well and the gap grows; miss one and it comes back sooner. Nothing you earned is taken away." />
      <LoadGate load={plan.load} label="your plan">
        {(active) => (
          <LoadGate load={reviews.load} label="your reviews">
            {(data) => <ReviewList active={active} items={data.reviews} />}
          </LoadGate>
        )}
      </LoadGate>
    </div>
  );
}

function ReviewList({ active, items }: { active: ActivePlanResponse; items: ReviewItem[] }) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: active.plan.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const titleOf = (id: string) => active.plan.skills.find((skill) => skill.skillId === id)?.title ?? id;
  const open = items.filter((item) => item.status === "due");
  const due = open.filter((item) => item.dueDate <= today);
  const upcoming = open.filter((item) => item.dueDate > today);
  const done = items.filter((item) => item.status === "done").slice(-10).reverse();
  return (
    <div className="space-y-4">
      <Card as="section" aria-labelledby="due-now">
        <h2 id="due-now" className="text-base font-semibold text-primary">
          Due now ({due.length})
        </h2>
        {due.length ? (
          <>
            <ul className="mt-2 space-y-1 text-sm text-secondary">
              {due.map((item) => (
                <li key={`${item.skillId}-${item.dueDate}`}>
                  {titleOf(item.skillId)} <span className="text-muted">(due {item.dueDate})</span>
                </li>
              ))}
            </ul>
            <ButtonLink className="mt-3" href="/app/today" variant="accent">
              Review in today&rsquo;s session
            </ButtonLink>
          </>
        ) : (
          <p className="mt-2 text-sm text-secondary">Nothing due. Well done.</p>
        )}
      </Card>
      <Card as="section" aria-labelledby="upcoming">
        <h2 id="upcoming" className="text-base font-semibold text-primary">
          Coming up
        </h2>
        {upcoming.length ? (
          <ul className="mt-2 space-y-1 text-sm text-secondary">
            {upcoming.map((item) => (
              <li key={`${item.skillId}-${item.dueDate}`}>
                {item.dueDate}: {titleOf(item.skillId)} <span className="text-muted">(after {item.offsetDays} {item.offsetDays === 1 ? "day" : "days"})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-secondary">Finish a lesson and its first review appears here.</p>
        )}
      </Card>
      {done.length ? (
        <Card as="section" aria-labelledby="done-reviews">
          <h2 id="done-reviews" className="text-base font-semibold text-primary">
            Recently reviewed
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-secondary">
            {done.map((item) => (
              <li key={`${item.skillId}-${item.dueDate}-done`}>
                {titleOf(item.skillId)} <Badge tone="neutral">Done</Badge>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
