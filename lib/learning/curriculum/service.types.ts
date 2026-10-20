/** Client-safe response shapes of the plan, session and roadmap routes. */
import type { TodaySession } from "../microlearning/assemble";
import type { PlayerScript } from "../microlearning/player";

export interface SessionPreview {
  /** Today's date in the plan's time zone, so the client can offer "back to today". */
  today: string;
  session: TodaySession;
  script: PlayerScript | null;
}
