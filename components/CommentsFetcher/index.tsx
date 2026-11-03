import {
  useState,
  ChangeEvent,
  FormEvent,
  useContext,
  useMemo,
} from "react";
import useSWR from "swr";
import DOMPurify from "dompurify";
import {
  Edit,
  Trash2,
  MessageSquare,
  ChevronDown,
  Check,
  X,
} from "lucide-react";

import UserInfoContext from "context/UserInfoContext";
import { CommentsError } from "lib/err/err";
import { CommentsPopup } from "../CommentsPopup";
import { authFetch } from "lib/auth/client";
import { authorLabel } from "lib/porch/public";

/** Public comment shape from the API: the author's display name, their email only if shared, and `isMine`. */
interface Comment {
  id?: string;
  message: string;
  sourceId: number | string;
  isMine?: boolean;
  authorName?: string | null;
  authorEmail?: string | null;
}

interface CommentsProps {
  sourceId: number | string;
  getRoute: "getPorchComments" | "getComments";
  postRoute: "postPorchComments" | "postComments";
}

// Sends the session (when signed in) so the API can mark the viewer's own comments.
const fetcher = async ([url]: [string, string]) => {
  const res = await authFetch(url);

  if (!res.ok) {
    throw new Error("Failed to fetch comments");
  }

  return res.json();
};

const countWords = (text: string): number =>
  text.trim().split(/\s+/).filter(Boolean).length;

export const CommentsFetcher = ({
  sourceId,
  getRoute,
  postRoute,
}: CommentsProps) => {
  const { userInfo } = useContext(UserInfoContext);
  const userEmail = userInfo?.email;

  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [editingComment, setEditingComment] =
    useState<Comment | null>(null);
  const [showComments, setShowComments] = useState(false);

  const {
    data: postComments = [],
    mutate,
    isValidating,
  } = useSWR<Comment[]>(
    sourceId ? [`/api/${getRoute}?sourceId=${encodeURIComponent(String(sourceId))}`, userInfo?.id ?? "guest"] : null,
    fetcher,
    {
      revalidateOnFocus: false,
    },
  );

  const wordLimit = 96;
  const wordCount = useMemo(() => countWords(comment), [comment]);
  const commentsCount = postComments?.length ?? 0;

  const onChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;

    setComment(value);

    if (!value.trim()) {
      setError("");
      return;
    }

    const words = countWords(value);

    if (words > wordLimit) {
      setError(CommentsError.wordLimitError);
      return;
    }

    setError("");
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!comment.trim()) {
      setError(CommentsError.onSubmitError);
      return;
    }

    if (countWords(comment) > wordLimit) {
      setError(CommentsError.wordLimitError);
      return;
    }

    if (!userEmail) {
      setError(CommentsError.notLoggedInError);
      return;
    }

    const newComment = {
      message: comment,
      sourceId,
    };

    try {
      setError("");
      setSuccessMessage("");

      const res = await authFetch(`/api/${postRoute}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newComment),
      });

      if (!res.ok) {
        throw new Error("Failed to post comment");
      }

      const data = await res.json();
      const savedComment = data.payload;

      await mutate([...(postComments ?? []), savedComment], false);

      setComment("");
      setSuccessMessage("Comment submitted!");
      setShowComments(true);
    } catch (err) {
      console.error(err);
      setError(CommentsError.fetchError);
    }
  };

  const toggleComments = () => {
    setShowComments((value) => !value);
    setSuccessMessage("");
    setError("");
  };

  const handleEditComment = (selectedComment: Comment) => {
    if (!userEmail) {
      setError(CommentsError.notLoggedInError);
      return;
    }

    if (!selectedComment.isMine) {
      setError("You can only edit your own comments.");
      return;
    }

    setEditingComment(selectedComment);
    setError("");
    setSuccessMessage("");
  };

  const saveEditedComment = async (updatedMessage: string) => {
    if (!editingComment?.id) return;

    try {
      const res = await authFetch(
        `/api/${postRoute}?id=${encodeURIComponent(editingComment.id)}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ message: updatedMessage }),
        },
      );

      if (!res.ok) {
        throw new Error("Failed to update comment");
      }

      const updatedComments = (postComments ?? []).map((item) =>
        item.id === editingComment.id
          ? { ...item, message: updatedMessage }
          : item,
      );

      await mutate(updatedComments, false);

      setSuccessMessage("Comment updated!");
      setEditingComment(null);
    } catch (err) {
      console.error(err);
      setError(CommentsError.fetchError);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const commentToDelete = (postComments ?? []).find(
      (item) => item.id === commentId,
    );

    if (!commentToDelete) return;

    if (!userEmail) {
      setError(CommentsError.notLoggedInError);
      return;
    }

    if (!commentToDelete.isMine) {
      setError("You can only delete your own comments.");
      return;
    }

    try {
      const res = await authFetch(`/api/${postRoute}?id=${encodeURIComponent(commentId)}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        throw new Error("Failed to delete comment");
      }

      await mutate(
        (postComments ?? []).filter((item) => item.id !== commentId),
        false,
      );

      setSuccessMessage("Comment deleted!");
    } catch (err) {
      console.error(err);
      setError(CommentsError.fetchError);
    }
  };

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={toggleComments}
        className="inline-flex items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3 text-sm font-semibold text-primary shadow-sm transition hover:border-primary hover:bg-subtle focus:outline-none focus:ring-2 focus:ring-functional"
      >
        <MessageSquare size={20} />

        <span>
          {showComments ? "Hide comments" : "Show comments"}
        </span>

        <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-subtle px-2 py-0.5 text-xs font-bold text-secondary">
          {commentsCount}
        </span>

        <ChevronDown
          size={18}
          className={`transition-transform ${showComments ? "rotate-180" : ""}`}
        />
      </button>

      {showComments ? (
        <div className="mt-4 space-y-4">
          <form
            onSubmit={onSubmit}
            className="rounded-2xl border border-border bg-white p-3 shadow-sm"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <textarea
                value={comment}
                onChange={onChange}
                placeholder="Write your comment..."
                rows={3}
                className="min-h-[96px] flex-1 resize-y rounded-xl border border-border px-4 py-3 text-sm text-primary outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-functional"
              />

              <div className="flex gap-2 sm:flex-col">
                <button
                  type="submit"
                  disabled={!!error || !comment.trim()}
                  className="inline-flex h-11 min-w-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-charcoal disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Submit comment"
                >
                  <Check size={18} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setComment("");
                    setError("");
                    setSuccessMessage("");
                  }}
                  className="inline-flex h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-white px-4 text-secondary transition hover:bg-subtle"
                  aria-label="Clear comment"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="mt-2 flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between">
              <span className="text-muted">
                {wordCount}/{wordLimit} words
              </span>

              <span>
                {isValidating ? (
                  <span className="text-muted">
                    Refreshing comments...
                  </span>
                ) : null}
              </span>

              {(error || successMessage) && (
                <span
                  className={
                    error ? "text-danger" : "text-success"
                  }
                >
                  {error || successMessage}
                </span>
              )}
            </div>
          </form>

          <div className="space-y-3">
            {(postComments ?? []).length > 0 ? (
              (postComments ?? []).map((item) => {
                const canEdit = !!userEmail && !!item.isMine;

                return (
                  <div
                    key={
                      item.id ?? `${item.sourceId}-${item.message.slice(0, 20)}`
                    }
                    className="rounded-2xl border border-border bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-primary">
                          {authorLabel(item.authorName, canEdit)}
                        </p>
                        {item.authorEmail ? (
                          <a href={`mailto:${item.authorEmail}`} className="block break-all text-xs text-accent hover:underline">
                            {item.authorEmail}
                          </a>
                        ) : null}
                      </div>

                      {canEdit ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditComment(item)}
                            className="rounded-lg p-2 text-primary transition hover:bg-subtle focus:outline-none focus:ring-2 focus:ring-functional"
                            aria-label="Edit comment"
                          >
                            <Edit size={16} />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteComment(item.id || "")
                            }
                            className="rounded-lg p-2 text-danger transition hover:bg-danger/10 focus:outline-none focus:ring-2 focus:ring-functional"
                            aria-label="Delete comment"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <div
                      className="prose prose-sm mt-2 max-w-none break-words text-primary"
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(item.message),
                      }}
                    />
                  </div>
                );
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-white p-5 text-center">
                <p className="text-sm font-medium text-muted">
                  No comments yet. Be the first one to comment.
                </p>
              </div>
            )}
          </div>

          {editingComment ? (
            <CommentsPopup
              title="Edit your comment"
              comment={editingComment.message}
              onClose={() => setEditingComment(null)}
              onSave={saveEditedComment}
              saveLabel="Save changes"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
