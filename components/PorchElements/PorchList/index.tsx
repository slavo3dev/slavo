import React, {
  useState,
  useEffect,
  useContext,
  useMemo,
  useRef,
} from "react";
import UserInfoContext from "@/context/UserInfoContext";
import { PorchDailyUpdate } from "../PorchDailyUpdate";
import { PorchType } from "@/Types/PorchTypes";
import { authFetch } from "lib/auth/client";
import { Flame } from "lucide-react";

interface PorchListProps {
  porchs: PorchType[];
  setPorchs: React.Dispatch<React.SetStateAction<PorchType[]>>;
}

export const PorchList: React.FC<PorchListProps> = ({
  porchs,
  setPorchs,
}) => {
  const { userInfo } = useContext(UserInfoContext);

  const [filtered, setFiltered] = useState(false);
  const [learningDays, setLearningDays] = useState(0);
  // Which update ids already have viewer flags, and for which user.
  const viewerLoaded = useRef<{ userId: string | null; ids: Set<string> }>({ userId: null, ids: new Set() });

  const filteringUpdatesPerUser = useMemo(() => {
    const updates = filtered ? porchs.filter((porch) => porch.isMine) : porchs;

    return updates
      .slice()
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime(),
      );
  }, [porchs, filtered]);

  const idsKey = porchs.map((porch) => porch.new_id).join(",");
  const userId = userInfo?.id ?? null;

  // Ask the server which updates are mine and which I liked. The server reads
  // the session token; no email is sent or received.
  useEffect(() => {
    const loaded = viewerLoaded.current;
    if (loaded.userId !== userId) {
      viewerLoaded.current = { userId, ids: new Set() };
      if (!userId) {
        setLearningDays(0);
        setFiltered(false);
        setPorchs((prev) =>
          prev.some((p) => p.isMine || p.likedByMe)
            ? prev.map((p) => ({ ...p, isMine: false, likedByMe: false }))
            : prev,
        );
      }
    }
    if (!userId) return;

    const missing = idsKey ? idsKey.split(",").filter((id) => !viewerLoaded.current.ids.has(id)) : [];
    if (!missing.length && viewerLoaded.current.ids.size) return;

    let cancelled = false;
    (async () => {
      try {
        const response = await authFetch("/api/porch/viewer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: missing }),
        });
        if (!response.ok || cancelled) return;
        const { learningDays: days, items } = (await response.json()) as {
          learningDays: number;
          items: Record<string, { isMine: boolean; likedByMe: boolean }>;
        };
        if (cancelled || viewerLoaded.current.userId !== userId) return;
        missing.forEach((id) => viewerLoaded.current.ids.add(id));
        setLearningDays(days);
        setPorchs((prev) => prev.map((p) => (items[p.new_id] ? { ...p, ...items[p.new_id] } : p)));
      } catch (error) {
        console.error("Error loading your Porch state:", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, idsKey, setPorchs]);

  const handleFiltering = () => {
    setFiltered((prevState) => !prevState);
  };

  return (
    <section className="py-8" aria-labelledby="porch-feed-heading">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="porch-feed-heading" className="text-2xl font-semibold text-primary">
              Latest updates
            </h2>
            <p className="mt-1 text-sm text-muted">
              Growth and learning news from the community.
            </p>
          </div>

          {userInfo?.email ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-tint px-3 py-1.5 text-sm font-semibold text-accent">
                <Flame className="h-4 w-4" aria-hidden="true" />
                {learningDays} learning {learningDays === 1 ? "day" : "days"}
              </span>
              <div className="inline-flex rounded-full border border-border bg-white p-1" role="group" aria-label="Filter updates">
                {[
                  { label: "All", active: !filtered },
                  { label: "Mine", active: filtered },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={option.active}
                    onClick={() => {
                      if (!option.active) handleFiltering();
                    }}
                    className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                      option.active ? "bg-primary text-white" : "text-secondary hover:text-primary"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          {filteringUpdatesPerUser.length > 0 ? (
            filteringUpdatesPerUser.map((porch) => (
              <PorchDailyUpdate
                key={porch.new_id || porch.created_at}
                porch={porch}
                setPorchs={setPorchs}
              />
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-white p-10 text-center">
              <p className="text-sm font-medium text-muted">
                {filtered ? "You haven\u2019t posted yet. Share your first update above." : "No daily updates yet."}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
