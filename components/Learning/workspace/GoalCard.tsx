"use client";

import { useState } from "react";
import type { ProfileResponse } from "lib/learning/api/contracts";
import { eventId, v1 } from "lib/learning/api/client";
import { Button, Card } from "@/components/ui";
import { useV1 } from "./useV1";

/** The learner's optional personal goal (up to 200 characters). Display only: it never changes what's taught. */
export function GoalCard() {
  const { load, reload } = useV1<ProfileResponse>("/profile");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  if (load.status !== "ready") return null;
  const goal = load.data.learningGoal;
  const save = async (value: string | null) => {
    const response = await v1(`/profile`, { method: "PUT", body: { clientEventId: eventId(), learningGoal: value } });
    if (!response.ok) {
      setMessage(response.message);
      return;
    }
    setMessage(null);
    setEditing(false);
    await reload();
  };
  return (
    <Card as="section" aria-labelledby="goal-heading">
      <h2 id="goal-heading" className="text-base font-semibold text-primary">
        Your goal
      </h2>
      {editing ? (
        <form
          className="mt-2 space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void save(draft.trim() ? draft.trim() : null);
          }}
        >
          <label htmlFor="learning-goal" className="block text-sm text-secondary">
            What do you want to be able to do? Up to 200 characters. Only you see it.
          </label>
          <input id="learning-goal" value={draft} maxLength={200} onChange={(event) => setDraft(event.target.value)} className="w-full rounded-xl border border-border bg-white px-3 py-2 text-base text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30" />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" size="sm">
              Save goal
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-1 text-sm text-secondary">{goal ?? "No goal yet. A short goal keeps your practice tied to your own work."}</p>
          <Button
            className="mt-2"
            variant="secondary"
            size="sm"
            onClick={() => {
              setDraft(goal ?? "");
              setEditing(true);
            }}
          >
            {goal ? "Edit goal" : "Add a goal"}
          </Button>
        </>
      )}
      {message ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {message}
        </p>
      ) : null}
    </Card>
  );
}
