import React, {
  FC,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { authFetch } from "lib/auth/client";
import UserInfoContext from "@/context/UserInfoContext";
import { CardLayout } from "@/components/Layout/CardsLayout";
import { CommentsFetcher } from "@/components/CommentsFetcher";

interface Fact {
  id: number;
  likesCount: number;
  likedByMe: boolean;
  text: string | null; // ✅ reflect real data (Supabase can return null)
  source: string;
  category?: string;
}

interface FreeSourceProps {
  fact: Fact;
  setFacts: React.Dispatch<React.SetStateAction<Fact[]>>;
}

export const FreeSource: FC<FreeSourceProps> = ({
  fact,
  setFacts,
}) => {
  const { userInfo } = useContext(UserInfoContext);

  const [isUpdating, setIsUpdating] = useState(false);
  const [hasVoted, setHasVoted] = useState(false);
  const [showMore, setShowMore] = useState(false);

  // ✅ Normalize text so it never crashes on slice
  const commentText = useMemo(
    () => (fact?.text ?? "").toString().trim(),
    [fact?.text],
  );

  // ✅ Better truncation behavior
  const MAX_LEN = 90;
  const shouldTruncate = commentText.length > MAX_LEN;

  const displayComment = useMemo(() => {
    if (!commentText) return "—"; // nice fallback
    if (showMore || !shouldTruncate) return commentText;
    return `${commentText.slice(0, MAX_LEN)}…`;
  }, [commentText, showMore, shouldTruncate]);

  // ✅ Keep showMore state sane if data changes (new fact, refreshed text, etc.)
  useEffect(() => {
    setShowMore(false);
  }, [fact.id, commentText]);

  useEffect(() => {
    setHasVoted(Boolean(userInfo?.email) && fact.likedByMe);
  }, [userInfo?.email, fact.likedByMe]);

  const handleMore = useCallback(() => setShowMore(true), []);

  // The server toggles only the signed-in user's own like and returns the new count.
  const handleVote = useCallback(async () => {
    if (!userInfo?.email || isUpdating) return;
    setIsUpdating(true);
    const previous = { likesCount: fact.likesCount, likedByMe: fact.likedByMe };
    const optimistic = { likesCount: Math.max(0, fact.likesCount + (fact.likedByMe ? -1 : 1)), likedByMe: !fact.likedByMe };
    const apply = (next: { likesCount: number; likedByMe: boolean }) => {
      setFacts((prev) => prev.map((f) => (f.id === fact.id ? { ...f, ...next } : f)));
      setHasVoted(next.likedByMe);
    };
    apply(optimistic);
    try {
      const response = await authFetch(`/api/sources/${fact.id}/like`, { method: "POST" });
      if (!response.ok) throw new Error(`Like failed with ${response.status}`);
      const body = (await response.json()) as { likesCount: number; likedByMe: boolean };
      apply({ likesCount: body.likesCount, likedByMe: body.likedByMe });
    } catch (err) {
      apply(previous);
      console.error("Error updating likes:", err);
      alert("Failed to update likes. Please try again.");
    } finally {
      setIsUpdating(false);
    }
  }, [userInfo?.email, isUpdating, fact.id, fact.likesCount, fact.likedByMe, setFacts]);

  const title = useMemo(
    () =>
      fact.category?.trim() ? fact.category : "Unknown Category",
    [fact.category],
  );

  return (
    <div className="group rounded-2xl transition-all duration-200">
      {/* ✅ style improvements while keeping your existing color system:
          - more spacing + nicer corners
          - subtle shadow on hover
          - keeps the same Tailwind colors (no new palette introduced)
      */}
      <div className="rounded-2xl bg-white shadow-sm ring-1 ring-black/5 transition-all duration-200 group-hover:shadow-md">
        <CardLayout
          title={title}
          porch={{
            source: fact.source,
            likesCount: fact.likesCount,
          }}
          displayComment={displayComment}
          commentText={commentText}
          showMore={showMore}
          handleVote={handleVote}
          isUpdating={isUpdating}
          handleMore={handleMore}
          formattedDate={undefined}
          isVoteDisabled={!userInfo?.email || isUpdating}
          hasVoted={hasVoted}
          isLoggedIn={!!userInfo?.email}
          extraContent={
            <div className="px-4 pb-6 pt-2 sm:px-6">
              {/* small layout polish; still same colors */}
              <div className="rounded-xl bg-subtle/60 p-3 sm:p-4">
                <CommentsFetcher
                  sourceId={fact.id}
                  getRoute="getComments"
                  postRoute="postComments"
                />
              </div>

              {/* Optional helper text when content is empty */}
              {!commentText && (
                <p className="mt-3 text-sm text-muted">
                  No description provided for this resource yet.
                </p>
              )}

              {/* Optional “show more” hint when truncation applies (CardLayout might already render a button) */}
              {!showMore && shouldTruncate && (
                <p className="mt-2 text-xs text-muted">
                  Tip: click “More” to read the full text.
                </p>
              )}
            </div>
          }
        />
      </div>
    </div>
  );
};
