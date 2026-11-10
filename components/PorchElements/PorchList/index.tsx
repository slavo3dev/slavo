import React, {
  useState,
  useEffect,
  useContext,
  useMemo,
} from "react";
import UserInfoContext from "@/context/UserInfoContext";
import { PorchDailyUpdate } from "../PorchDailyUpdate";
import { PorchType } from "@/Types/PorchTypes";
import supabase from "lib/supabase";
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
  const [dailyUpdates, setDailyUpdates] =
    useState<PorchType[]>(porchs);
  const [learningDays, setLearningDays] = useState(0);

  useEffect(() => {
    setDailyUpdates(porchs);
  }, [porchs]);

  const filteringUpdatesPerUser = useMemo(() => {
    const updates = filtered
      ? dailyUpdates.filter(
          (porch) => porch.email === userInfo?.email,
        )
      : dailyUpdates;

    return updates
      .slice()
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime(),
      );
  }, [dailyUpdates, userInfo?.email, filtered]);

  useEffect(() => {
    const fetchLearningDays = async () => {
      if (!userInfo?.email) return;

      const { count, error } = await supabase
        .from("porch")
        .select("*", { count: "exact", head: true })
        .eq("email", userInfo.email);

      if (error) {
        console.error(
          "Error fetching learning days from Supabase:",
          error,
        );
        return;
      }

      setLearningDays(count || 0);
    };

    fetchLearningDays();
  }, [userInfo?.email]);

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
