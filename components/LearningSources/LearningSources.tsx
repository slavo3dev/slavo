/* eslint-disable @typescript-eslint/no-explicit-any */
import { FC, useMemo, useEffect,useState, useContext} from "react";
import { NewResourceFrom } from "../Forms";
import { FreeSourcesList } from "../FreeSourcesList";
import { CategoryFilter } from "../CategoryFilter";
import { Title } from "../Title";
import UserInfoContext from "@/context/UserInfoContext";
import { authFetch } from "lib/auth/client";

interface Source {
  id: number;
  likesCount: number;
  likedByMe: boolean;
  text: string;
  source: string;
  category?: string; 
}
type LearningSourcesProps = {
  sources: Source[];
};

export const LearningSources: FC<LearningSourcesProps> = ({
  sources,
}) => {
  const { userInfo } = useContext(UserInfoContext);
  const [facts, setFacts] = useState<Source[]>(sources);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [currentCategory, setCurrentCategory] =
    useState<string>("all");

  // Which entries the signed-in viewer liked comes from the server; the page never receives like lists.
  const userId = userInfo?.id ?? null;
  const idsKey = facts.map((fact) => fact.id).join(",");
  useEffect(() => {
    let cancelled = false;
    if (!userId) {
      setFacts((current) => (current.some((fact) => fact.likedByMe) ? current.map((fact) => ({ ...fact, likedByMe: false })) : current));
      return;
    }
    const ids = idsKey ? idsKey.split(",").map(Number) : [];
    if (!ids.length) return;
    authFetch("/api/sources/viewer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { items?: Record<string, { likedByMe: boolean }> } | null) => {
        if (cancelled || !body?.items) return;
        const items = body.items;
        setFacts((current) => current.map((fact) => ({ ...fact, likedByMe: items[String(fact.id)]?.likedByMe ?? false })));
      })
      .catch(() => {
        // Keep counts only; liked state just isn't highlighted.
      });
    return () => {
      cancelled = true;
    };
  }, [userId, idsKey]);

  const filteredFacts = useMemo(() => {
    if (currentCategory === "all") {
      return facts;
    }

    return facts.filter(
      (facts: any) => facts.category === currentCategory,
    );
  }, [currentCategory, facts]);

  const handleOnClose = () => {
    setShowForm(true);
  };

  return (
    <div className="py-12 bg-subtle sm:py-16 lg:py-20">
      {showForm && (
        <NewResourceFrom
          setSources={setFacts}
          setShowForm={setShowForm}
        />
      )}
      <section className="px-4 mx-auto sm:px-6 lg:px-8 max-w-7xl overflow-hidden">
        <Title title={"Learning Sources"} />
        <CategoryFilter setCurrentCategory={setCurrentCategory} />
        <div>
          <FreeSourcesList
            facts={filteredFacts}
            setFacts={setFacts}
          />
        </div>
      </section>
      {userInfo && (
        <div className="w-full flex items-center justify-center pb-5">
          <button
            className="hover:bg-subtle bg-primary text-white hover:text-danger font-bold py-2 px-4 rounded w-1/2"
            onClick={handleOnClose}
          >
            Add Source
          </button>
        </div>
      )}
    </div>
  );
};
