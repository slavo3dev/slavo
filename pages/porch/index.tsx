import { GetStaticProps, NextPage } from "next";
import { useState, useCallback } from "react";
import InfiniteScroll from "react-infinite-scroll-component";

import { supabasePublic } from "lib/supabase/public";
import { Loader } from "@/components/ui/Loader";
import {
  HeadBasePage,
  PorchList,
  PorchHeader,
  PorchForm,
} from "@components";
import { PorchType } from "@/Types/PorchTypes";
import { PORCH_PUBLIC_COLUMNS, PORCH_PUBLIC_VIEW, toPublicPorch } from "lib/porch/public";
import { failPublicRead } from "lib/supabase/publicRead";

const InfiniteScrollComponent = InfiniteScroll as any;

interface PorchPageProps {
  initialPorchs: PorchType[];
}

const PAGE_SIZE = 100;

const PorchPage: NextPage<PorchPageProps> = ({ initialPorchs }) => {
  const [showForm, setShowForm] = useState(false);
  const [porchList, setPorchs] = useState<PorchType[]>(initialPorchs);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(
    initialPorchs.length === PAGE_SIZE,
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadMorePorchs = useCallback(async () => {
    try {
      // Public feed API: display fields and like counts only, never emails.
      const response = await fetch(`/api/porch/feed?offset=${page * PAGE_SIZE}&limit=${PAGE_SIZE}`);

      if (!response.ok) {
        // Stop paging and say so, instead of silently showing no more updates.
        setHasMore(false);
        setLoadError("More updates are unavailable right now. Please try again later.");
        return;
      }

      const newPorchs = (await response.json()) as PorchType[];

      if (newPorchs && Array.isArray(newPorchs)) {
        setPorchs((prevPorchs) => [...prevPorchs, ...newPorchs]);
        setPage((prevPage) => prevPage + 1);
        setHasMore(newPorchs.length === PAGE_SIZE);
      }
    } catch {
      setHasMore(false);
      setLoadError("More updates are unavailable right now. Please try again later.");
    }
  }, [page]);

  return (
    <>
      <HeadBasePage
        title="Share Your Daily Learning Journey - Career Change in Web Development"
        description="Join our community to share your daily learning updates and track your progress in web development. Engage with others on the same career change journey, get support, and stay motivated. Start your path to a bright future with Slavo.io!"
      />

      <main className="relative min-h-screen bg-page px-4 py-8 text-primary sm:px-6 lg:px-8">
        {showForm && (
          <div className="fixed inset-0 z-40 bg-black/30" />
        )}

        <div className="mx-auto max-w-5xl">
          <PorchHeader
            showForm={showForm}
            setShowForm={setShowForm}
          />

          {showForm && (
            <div className="relative z-50 mb-8 flex justify-center">
              <PorchForm
                setPorchs={setPorchs}
                setShowForm={setShowForm}
              />
            </div>
          )}

          <InfiniteScrollComponent
            dataLength={porchList.length}
            next={loadMorePorchs}
            hasMore={hasMore}
            loader={<Loader title="Loading more updates..." />}
            endMessage={
              loadError ? (
                <p role="status" className="py-8 text-center text-sm font-medium text-danger">
                  {loadError}
                </p>
              ) : (
                <p className="py-8 text-center text-sm font-medium text-muted">
                  Yay! You have seen it all
                </p>
              )
            }
          >
            <PorchList porchs={porchList} setPorchs={setPorchs} />
          </InfiniteScrollComponent>
        </div>
      </main>
    </>
  );
};

export default PorchPage;

export const getStaticProps: GetStaticProps = async () => {
  // Public display columns only (the database grants nothing else to anon).
  const { data: porchs, error } = await supabasePublic
    .from(PORCH_PUBLIC_VIEW)
    .select(PORCH_PUBLIC_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE);

  // Never publish an empty Porch because a read failed: the build stops, and a background
  // revalidation keeps the last good page.
  if (error) failPublicRead("Porch feed", error);

  return {
    props: {
      initialPorchs: (porchs ?? []).map((row) => toPublicPorch(row)),
    },
    revalidate: 60,
  };
};
