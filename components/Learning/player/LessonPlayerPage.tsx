"use client";

import { useEffect, useRef, useState } from "react";
import { useSupabaseUser } from "lib/auth/useSupabaseUser";
import { previewOwnerChange } from "lib/learning/onboarding/answers";
import type { PlayerScript, PlayerState } from "lib/learning/microlearning/player";
import { LessonPlayer } from "./LessonPlayer";

const PREFIX = "slavo.player.v1:";

/**
 * A standalone lesson in the player. Pause and resume within this browser
 * tab (sessionStorage), keyed by lesson id and version, so a changed lesson
 * starts fresh. Signing out or switching accounts clears every saved script.
 */
export function LessonPlayerPage({ script }: { script: PlayerScript }) {
  const key = `${PREFIX}${script.id}`;
  const [state, setState] = useState<PlayerState | undefined>(undefined);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(key);
      if (saved) setState(JSON.parse(saved) as PlayerState);
    } catch {
      // Storage unavailable: the lesson still works, without resume.
    }
  }, [key]);

  const { userInfo, ready } = useSupabaseUser();
  const owner = useRef<string | null | undefined>(undefined);
  const userId = userInfo?.id ?? null;
  useEffect(() => {
    if (!ready) return;
    if (previewOwnerChange(owner.current, userId) === "clear") {
      try {
        Object.keys(window.sessionStorage)
          .filter((entry) => entry.startsWith(PREFIX))
          .forEach((entry) => window.sessionStorage.removeItem(entry));
      } catch {
        // ignore
      }
      setState(undefined);
    }
    owner.current = userId;
  }, [ready, userId]);

  const update = (next: PlayerState) => {
    setState(next);
    try {
      window.sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return <LessonPlayer script={script} state={state} onStateChange={update} headingLevel={1} />;
}
