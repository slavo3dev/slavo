import React, {
  useState,
  useContext,
  useEffect,
  useMemo,
} from "react";
import {
  Edit,
  Link as LinkIcon,
  Save,
  X,
  Heart,
  Sprout,
} from "lucide-react";

import UserInfoContext from "@/context/UserInfoContext";
import { CommentsFetcher } from "@/components/CommentsFetcher";
import { authFetch } from "lib/auth/client";
import { PorchType } from "@/Types/PorchTypes";
import { authorLabel } from "lib/porch/public";

interface PorchDailyUpdateProps {
  porch: PorchType;
  setPorchs: React.Dispatch<React.SetStateAction<PorchType[]>>;
}

const formatDate = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  // UTC, like the server render, so the static HTML and the browser agree (React error 418).
  return `${(date.getUTCMonth() + 1).toString().padStart(2, "0")}-${date
    .getUTCDate()
    .toString()
    .padStart(2, "0")}-${date.getUTCFullYear()}`;
};

const relativeDate = (value: string, now: number | null) => {
  if (now === null) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.floor((now - date.getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

export const PorchDailyUpdate: React.FC<PorchDailyUpdateProps> = ({
  porch,
  setPorchs,
}) => {
  const { userInfo } = useContext(UserInfoContext);

  const [isUpdating, setIsUpdating] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [textUpdate, setTextUpdate] = useState(porch.text || "");
  // Relative dates are computed after mount so static HTML and the client agree.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
  }, []);

  // Ownership and like state come from the server (/api/porch/viewer); the
  // browser never receives author emails or the list of who liked an update.
  const isOwner = !!userInfo?.email && porch.isMine;
  const hasVoted = !!userInfo?.email && porch.likedByMe;
  const likesCount = porch.likesCount;

  const formattedDate = useMemo(
    () => formatDate(porch.created_at),
    [porch.created_at],
  );

  const safeSource = useMemo(
    () => (porch.source || "").toString().trim(),
    [porch.source],
  );

  const sourceHref = useMemo(() => {
    if (!safeSource) return "";

    return safeSource.startsWith("http")
      ? safeSource
      : `https://${safeSource.replace(/^\/+/, "")}`;
  }, [safeSource]);

  const sourceLabel = useMemo(() => {
    if (!sourceHref) return "";
    try {
      const url = new URL(sourceHref);
      return `${url.hostname.replace(/^www\./, "")}${url.pathname === "/" ? "" : url.pathname}`;
    } catch {
      return safeSource;
    }
  }, [sourceHref, safeSource]);

  const commentText = porch.text || "";
  const displayComment =
    showMore || commentText.length <= 180
      ? commentText
      : `${commentText.slice(0, 180)}...`;

  useEffect(() => {
    if (!isEditing) {
      setTextUpdate(porch.text || "");
    }
  }, [porch.text, isEditing]);

  const handleVote = async () => {
    if (!userInfo?.email || isUpdating) return;

    setIsUpdating(true);

    try {
      const response = await authFetch(`/api/porch/${encodeURIComponent(porch.new_id)}/like`, { method: "POST" });

      if (!response.ok) {
        console.error("Error updating likes:", response.status);
        alert(response.status === 401 ? "Please log in again to like updates." : "Failed to update likes. Please try again.");
        return;
      }

      const { likesCount: nextCount, likedByMe } = (await response.json()) as { likesCount: number; likedByMe: boolean };

      setPorchs((porchs) =>
        porchs.map((p) =>
          p.new_id === porch.new_id
            ? { ...p, likesCount: nextCount, likedByMe }
            : p,
        ),
      );
    } catch (err) {
      console.error("Unexpected error:", err);
      alert("An unexpected error occurred. Please try again.");
    } finally {
      setIsUpdating(false);
    }
  };

  const submitChange = async () => {
    const nextText = textUpdate.trim();

    if (!nextText) return;

    setIsUpdating(true);

    try {
      const response = await authFetch(`/api/porch/${encodeURIComponent(porch.new_id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: nextText }),
      });

      if (!response.ok) {
        console.error("Error updating porch:", response.status);
        alert(response.status === 403 ? "You can only edit your own updates." : "Failed to update. Please try again.");
        return;
      }

      setPorchs((prevPorchs) =>
        prevPorchs.map((p) =>
          p.new_id === porch.new_id ? { ...p, text: nextText } : p,
        ),
      );

      setIsEditing(false);
    } catch (err) {
      console.error("Unexpected error:", err);
      alert("An unexpected error occurred.");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <article className="rounded-2xl border border-border bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              isOwner ? "bg-accent text-white" : "bg-tint text-accent"
            }`}
            aria-hidden="true"
          >
            <Sprout className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-primary">
              {authorLabel(porch.authorName, isOwner)}
            </p>
            {porch.authorEmail ? (
              <a href={`mailto:${porch.authorEmail}`} className="block break-all text-xs text-accent hover:underline">
                {porch.authorEmail}
              </a>
            ) : null}
            {formattedDate ? (
              <p className="text-xs text-muted">
                <time dateTime={porch.created_at} title={formattedDate}>
                  {relativeDate(porch.created_at, now) || formattedDate}
                </time>
              </p>
            ) : null}
          </div>
        </div>

        {isOwner ? (
          <div className="flex items-center gap-2">
            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={submitChange}
                  disabled={isUpdating || !textUpdate.trim()}
                  className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save size={15} />
                  Save
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTextUpdate(porch.text || "");
                    setIsEditing(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1.5 text-sm font-semibold text-secondary transition-colors hover:border-primary hover:text-primary"
                >
                  <X size={15} />
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium text-secondary transition-colors hover:bg-subtle hover:text-primary"
              >
                <Edit size={15} />
                Edit
              </button>
            )}
          </div>
        ) : null}
      </header>

      <div className="mt-4">
        {isEditing ? (
          <textarea
            value={textUpdate}
            onChange={(e) => setTextUpdate(e.target.value)}
            className="min-h-[120px] w-full resize-y rounded-xl border border-border bg-white px-4 py-3 text-base leading-7 text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-functional"
            placeholder="Write your update..."
          />
        ) : (
          <p className="whitespace-pre-wrap text-base leading-7 text-primary">
            {displayComment || "\u2014"}

            {!showMore && commentText.length > 180 ? (
              <button
                type="button"
                onClick={() => setShowMore(true)}
                className="ml-2 font-semibold text-accent hover:underline"
              >
                Read more
              </button>
            ) : null}
          </p>
        )}

        {safeSource ? (
          <a
            href={sourceHref}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-subtle px-3 py-1.5 text-sm text-secondary transition-colors hover:border-accent hover:text-accent"
          >
            <LinkIcon size={14} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{sourceLabel}</span>
          </a>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4">
        {userInfo?.email ? (
          <button
            type="button"
            onClick={handleVote}
            disabled={isUpdating}
            aria-pressed={hasVoted}
            aria-label={hasVoted ? "Unlike this update" : "Like this update"}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              hasVoted
                ? "bg-tint text-accent"
                : "border border-border bg-white text-secondary hover:border-accent hover:text-accent"
            }`}
          >
            <Heart size={16} className={hasVoted ? "fill-current" : ""} aria-hidden="true" />
            {likesCount}
          </button>
        ) : (
          <span className="inline-flex items-center gap-2 px-1 text-sm font-semibold text-secondary">
            <Heart size={16} aria-hidden="true" />
            {likesCount} {likesCount === 1 ? "like" : "likes"}
          </span>
        )}
      </div>

      <div className="mt-3">
        <CommentsFetcher
          sourceId={porch.new_id}
          getRoute="getPorchComments"
          postRoute="postPorchComments"
        />
      </div>
    </article>
  );
};
