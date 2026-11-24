"use client";

import type { JournalResponse } from "lib/learning/api/contracts";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { LoadGate } from "./WorkspaceStates";
import { useV1 } from "./useV1";

const PROMPTS: Record<string, string> = { what: "What I did", how: "How it works", problem: "The problem it solves", learned: "What I learned" };

/** The learning journal: the learner's own explanations, notes and reflections. Private to them. */
export function JournalWorkspace() {
  const { load } = useV1<JournalResponse>("/journal");
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 lg:py-12">
      <PageHeader eyebrow="Your workspace" title="Learning journal" description="Your explanations of your own work, notes and reflections. Private to you: never shared, and never sent to AI." />
      <LoadGate load={load} label="your journal">
        {(journal) =>
          journal.entries.length || journal.reflections.length ? (
            <div className="space-y-4">
              {journal.entries.map((entry) => (
                <Card as="article" key={`${entry.sessionId}-${entry.skillId}`} aria-labelledby={`entry-${entry.sessionId}-${entry.skillId}`}>
                  <p className="text-xs text-muted">{entry.date}</p>
                  <h2 id={`entry-${entry.sessionId}-${entry.skillId}`} className="mt-1 text-lg font-semibold text-primary">
                    {entry.title}
                  </h2>
                  <dl className="mt-3 space-y-3">
                    {Object.entries(PROMPTS).map(([key, label]) =>
                      entry.explanation[key as keyof typeof entry.explanation] ? (
                        <div key={key}>
                          <dt className="text-sm font-semibold text-primary">{label}</dt>
                          <dd className="m-0 mt-0.5 whitespace-pre-line break-words text-sm text-secondary">{entry.explanation[key as keyof typeof entry.explanation]}</dd>
                        </div>
                      ) : null,
                    )}
                    {entry.notes.map((note) => (
                      <div key={note.blockId}>
                        <dt className="text-sm font-semibold text-primary">Notes</dt>
                        <dd className="m-0 mt-0.5 whitespace-pre-line break-words text-sm text-secondary">{note.text}</dd>
                      </div>
                    ))}
                    {entry.reflection ? (
                      <div>
                        <dt className="text-sm font-semibold text-primary">Reflection</dt>
                        <dd className="m-0 mt-0.5 whitespace-pre-line break-words text-sm text-secondary">{entry.reflection}</dd>
                      </div>
                    ) : null}
                  </dl>
                </Card>
              ))}
              {journal.reflections.map((reflection) => (
                <Card as="article" key={reflection.sessionId} aria-label={`Reflection, ${reflection.date}`}>
                  <p className="text-xs text-muted">{reflection.date} · Reflection</p>
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-secondary">{reflection.text}</p>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState title="Your journal is empty" description="When you finish a lesson, you explain your work in four short answers. They're kept here, with your reflections." />
          )
        }
      </LoadGate>
    </div>
  );
}
