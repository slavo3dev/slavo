"use client";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type Dispatch, type FormEvent, type KeyboardEvent, type ReactNode, type SetStateAction } from "react";
import { usePathname } from "next/navigation";
import UserInfoContext from "context/UserInfoContext";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ExternalLink, Info, MessageCircle, RotateCcw, X } from "lucide-react";
import type { AiMentorContextResponse, AiMentorMessage, AiMentorMessagesRequest, AiMentorMessagesResponse } from "lib/learning/api/contracts";
import { v1 } from "lib/learning/api/client";
import { Badge, Button } from "@/components/ui";

/**
 * The AI Learning Mentor overlay (B7): a floating "Ask AI Mentor" button on every workspace page
 * (not on /app/mentor, the human review workspace) that opens a chat beside the lesson. It never
 * navigates, so the player and its unsaved state stay where they are.
 *
 * - Desktop (≥1024 px): a right-side panel; the page narrows beside it and stays usable.
 * - Tablet (640–1023 px): a full-height drawer over the right of the page, not modal.
 * - Phone (<640 px): a full-screen drawer; the page behind is inert until it closes.
 *
 * The conversation lives in this tab's memory only and is never stored. Each question sends the
 * recent turns (bounded) and a reference to the current lesson; the server resolves the lesson
 * itself and shares only its teaching text. Answers can't change progress.
 */

export interface AiMentorLessonRef {
  sessionId: string;
  lessonId: string;
  stepId?: string;
}

const MentorContext = createContext<{ setLesson: (ref: AiMentorLessonRef | null) => void } | null>(null);

/** Tells the overlay which lesson (and step) the learner is on. Pass null when there is none. */
export function useAiMentorLesson(ref: AiMentorLessonRef | null): void {
  const context = useContext(MentorContext);
  const setLesson = context?.setLesson;
  // A string key, so a new object with the same fields doesn't re-run the effect.
  const key = ref ? JSON.stringify([ref.sessionId, ref.lessonId, ref.stepId ?? ""]) : "";
  useEffect(() => {
    if (!setLesson) return;
    if (key) {
      const [sessionId, lessonId, stepId] = JSON.parse(key) as [string, string, string];
      setLesson({ sessionId, lessonId, ...(stepId ? { stepId } : {}) });
    } else setLesson(null);
    return () => setLesson(null);
  }, [setLesson, key]);
}

/** Matches lib/ai/learningMentor.server.ts. */
const MAX_HISTORY_MESSAGES = 12;
const MAX_USER_MESSAGE_LENGTH = 2000;
const MAX_ASSISTANT_MESSAGE_LENGTH = 6000;
/** Questions per conversation before the learner is asked to start a new one. */
const MAX_QUESTIONS = 20;

type Entry = { id: number; role: "user" | "assistant"; content: string; cutShort?: boolean };
type ContextLoad = { status: "loading" } | { status: "ready"; data: AiMentorContextResponse } | { status: "not_ready" } | { status: "error"; message: string };
type Failure = { message: string; retry: boolean };

/** The turns to send: the most recent ones, starting with a learner message, plus the new question. */
export function outgoingMessages(entries: Entry[], question: string): AiMentorMessage[] {
  let recent = entries.slice(-(MAX_HISTORY_MESSAGES - 1));
  if (recent[0]?.role === "assistant") recent = recent.slice(1);
  const history = recent.map((entry) => ({ role: entry.role, content: entry.role === "assistant" ? entry.content.slice(0, MAX_ASSISTANT_MESSAGE_LENGTH) : entry.content }));
  return [...history, { role: "user", content: question }];
}

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

export function AiMentorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const [lesson, setLessonState] = useState<AiMentorLessonRef | null>(null);
  const [open, setOpen] = useState(false);
  // The conversation outlives the panel: closing it, or moving between workspace pages, keeps it.
  const conversation = useState<Entry[]>([]);
  const phone = useMedia("(max-width: 639px)");
  const launcher = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const setLesson = useCallback((ref: AiMentorLessonRef | null) => setLessonState(ref), []);
  const value = useMemo(() => ({ setLesson }), [setLesson]);
  const { userInfo } = useContext(UserInfoContext);
  // Signed-out visitors are on their way to /login; the human mentor review workspace is a
  // different job. No AI overlay in either case.
  const hidden = !userInfo || pathname.startsWith("/app/mentor");

  useEffect(() => {
    if (wasOpen.current && !open) launcher.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return (
    <MentorContext.Provider value={value}>
      <div className={open && !hidden ? "pb-24 lg:pr-[26rem]" : hidden ? undefined : "pb-24"} inert={open && phone && !hidden ? true : undefined}>
        {children}
      </div>
      {hidden ? null : open ? (
        <MentorPanel lesson={lesson} onClose={() => setOpen(false)} modal={phone} conversation={conversation} />
      ) : (
        <button
          ref={launcher}
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Ask AI Mentor
        </button>
      )}
    </MentorContext.Provider>
  );
}

function contextQuery(ref: AiMentorLessonRef | null): string {
  if (!ref) return "";
  const params = new URLSearchParams({ sessionId: ref.sessionId, lessonId: ref.lessonId, ...(ref.stepId ? { stepId: ref.stepId } : {}) });
  return `?${params.toString()}`;
}

function MentorPanel({ lesson, onClose, modal, conversation }: { lesson: AiMentorLessonRef | null; onClose: () => void; modal: boolean; conversation: [Entry[], Dispatch<SetStateAction<Entry[]>>] }) {
  const headingId = useId();
  const inputId = useId();
  const hintId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [entries, setEntries] = conversation;
  const nextId = useRef(entries.reduce((max, entry) => Math.max(max, entry.id), 0) + 1);
  const [context, setContext] = useState<ContextLoad>({ status: "loading" });
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const query = contextQuery(lesson);

  useEffect(() => {
    input.current?.focus();
  }, []);

  useEffect(() => {
    let active = true;
    setContext({ status: "loading" });
    void v1<AiMentorContextResponse>(`/ai-mentor/context${query}`).then((result) => {
      if (!active) return;
      if (result.ok) setContext({ status: "ready", data: result.data });
      else if (result.code === "NOT_READY") setContext({ status: "not_ready" });
      else if (result.code === "NOT_FOUND") setContext({ status: "ready", data: { lesson: null, assessmentStep: false, suggestions: [] } });
      else setContext({ status: "error", message: result.message });
    });
    return () => {
      active = false;
    };
  }, [query]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [entries, pending, failure]);

  const questions = entries.filter((entry) => entry.role === "user").length;
  const full = questions >= MAX_QUESTIONS;
  const unavailable = context.status === "not_ready";

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || pending || full || unavailable) return;
    if (text.length > MAX_USER_MESSAGE_LENGTH) {
      setFailure({ message: `Keep your question under ${MAX_USER_MESSAGE_LENGTH.toLocaleString("en-US")} characters.`, retry: false });
      return;
    }
    setFailure(null);
    setPending(text);
    setDraft("");
    const body: AiMentorMessagesRequest = { messages: outgoingMessages(entries, text), ...(lesson ? { context: lesson } : {}) };
    const result = await v1<AiMentorMessagesResponse>("/ai-mentor/messages", { method: "POST", body });
    setPending(null);
    if (result.ok) {
      setEntries((current) => [...current, { id: nextId.current++, role: "user", content: text }, { id: nextId.current++, role: "assistant", content: result.data.answer, cutShort: result.data.cutShort }]);
      return;
    }
    // Keep the question so "Try again" (or an edit) can send it again.
    setDraft(text);
    setFailure({ message: result.message, retry: result.code !== "INVALID_INPUT" && result.code !== "NOT_READY" });
    input.current?.focus();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(draft);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void ask(draft);
    }
  };

  const restart = () => {
    setEntries([]);
    setFailure(null);
    setDraft("");
    input.current?.focus();
  };

  const data = context.status === "ready" ? context.data : null;

  return (
    <section
      role="dialog"
      aria-modal={modal ? "true" : "false"}
      aria-labelledby={headingId}
      data-testid="ai-mentor-panel"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex flex-col bg-white sm:left-auto sm:w-[26rem] sm:border-l sm:border-border"
    >
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 id={headingId} className="text-base font-semibold text-primary">
          AI Learning Mentor
        </h2>
        <div className="flex items-center gap-1">
          {entries.length ? (
            <Button variant="ghost" size="sm" onClick={restart}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              New conversation
            </Button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the AI Mentor"
            className="rounded-full p-2 text-secondary hover:bg-subtle hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-functional"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div ref={log} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <div className="rounded-lg border border-border bg-page p-3 text-sm" aria-live="polite">
          {context.status === "loading" ? (
            <p className="text-muted">Loading your lesson…</p>
          ) : context.status === "not_ready" ? (
            <p className="text-primary">
              The AI Mentor in your workspace turns on with saved learning, which isn&rsquo;t switched on yet. You can still use the{" "}
              <a href="/mentor" target="_blank" rel="noopener noreferrer">
                full AI Mentor page (opens in a new tab)
              </a>
              .
            </p>
          ) : context.status === "error" ? (
            <p className="text-danger">We couldn&rsquo;t load your lesson: {context.message} You can still ask a general question.</p>
          ) : data?.lesson ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Current lesson</p>
                {data.lesson.status === "preview" ? <Badge tone="outline">Preview lesson</Badge> : null}
              </div>
              <p className="mt-1 font-semibold text-primary">{data.lesson.title}</p>
              <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">{data.lesson.objectives.length === 1 ? "Learning objective" : "Learning objectives"}</p>
              <ul className="m-0 mt-1 list-none space-y-1 p-0 text-secondary">
                {data.lesson.objectives.map((objective) => (
                  <li key={objective}>{objective}</li>
                ))}
              </ul>
              {data.assessmentStep ? (
                <p className="mt-2 flex gap-2 text-primary">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  You&rsquo;re on a graded question. The mentor explains ideas and gives hints, not answers.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-secondary">No lesson open. Ask about your learning, AI at work or your career.</p>
          )}
        </div>

        <p className="text-xs text-muted">
          Answers come from AI and can be wrong: check anything important. This chat isn&rsquo;t saved and can&rsquo;t change your progress. Your journal, evidence and goal aren&rsquo;t shared unless you type them here; keep passwords and confidential work data out.
        </p>

        {!entries.length && !pending && data?.suggestions.length ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Suggested questions</p>
            <ul className="m-0 mt-2 list-none space-y-2 p-0">
              {data.suggestions.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => void ask(suggestion)}
                    className="w-full rounded-lg border border-border bg-white px-3 py-2 text-left text-sm text-primary hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-functional"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div role="log" aria-label="Conversation" aria-busy={pending ? "true" : "false"} className="space-y-4">
          {entries.map((entry) =>
            entry.role === "user" ? (
              <div key={entry.id} className="ml-8 rounded-lg bg-tint px-3 py-2 text-sm text-primary">
                <p className="sr-only">You asked:</p>
                <p className="whitespace-pre-wrap break-words">{entry.content}</p>
              </div>
            ) : (
              <div key={entry.id} className="mr-4 text-sm text-primary">
                <p className="sr-only">AI Mentor:</p>
                <div className="prose prose-sm max-w-none break-words prose-headings:text-primary prose-a:text-accent">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      a: ({ href, children }) => (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {entry.content}
                  </ReactMarkdown>
                </div>
                {entry.cutShort ? <p className="mt-1 text-xs italic text-muted">This answer was cut short. Ask a narrower question for the rest.</p> : null}
              </div>
            ),
          )}
          {pending ? (
            <>
              <div className="ml-8 rounded-lg bg-tint px-3 py-2 text-sm text-primary">
                <p className="sr-only">You asked:</p>
                <p className="whitespace-pre-wrap break-words">{pending}</p>
              </div>
              <p role="status" className="text-sm text-muted">
                The AI Mentor is thinking…
              </p>
            </>
          ) : null}
        </div>

        {failure ? (
          <div role="alert" className="rounded-lg border border-border p-3 text-sm">
            <p className="text-danger">{failure.message}</p>
            {failure.retry ? (
              <Button className="mt-2" variant="secondary" size="sm" onClick={() => void ask(draft)}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Try again
              </Button>
            ) : null}
          </div>
        ) : null}

        {full ? (
          <p role="status" className="text-sm text-primary">
            This conversation is long. Start a new one to keep answers focused.
          </p>
        ) : null}
      </div>

      <form onSubmit={submit} className="border-t border-border px-4 py-3">
        <label htmlFor={inputId} className="text-sm font-medium text-primary">
          Your question
        </label>
        <textarea
          ref={input}
          id={inputId}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          rows={3}
          maxLength={MAX_USER_MESSAGE_LENGTH}
          disabled={full || unavailable}
          aria-describedby={hintId}
          className="mt-1 block w-full resize-none rounded-lg border border-border px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-functional disabled:bg-subtle"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p id={hintId} className="text-xs text-muted">
            Enter sends; Shift+Enter adds a line.{draft.length > MAX_USER_MESSAGE_LENGTH - 200 ? ` ${MAX_USER_MESSAGE_LENGTH - draft.length} characters left.` : ""}
          </p>
          <Button type="submit" variant="accent" size="sm" disabled={!draft.trim() || Boolean(pending) || full || unavailable}>
            {pending ? "Sending…" : "Send"}
          </Button>
        </div>
        <p className="mt-2 text-xs">
          <a href="/mentor" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">
            Open the full AI Mentor page (opens in a new tab)
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </p>
      </form>
    </section>
  );
}
