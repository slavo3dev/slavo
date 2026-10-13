import type { Metadata } from "next";
import { StartWizard } from "@/components/Learning/onboarding/StartWizard";
import { getTrack } from "lib/learning/catalog";

export const metadata: Metadata = {
  title: "Find your starting point",
  description: "Tell us your goals, experience and time, then take a short placement check. A preview: nothing is saved.",
  alternates: { canonical: "/start" },
  // A personal, unsaved tool page: keep it out of search results.
  robots: { index: false, follow: true },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function StartPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).track;
  const slug = typeof raw === "string" && raw.length <= 64 ? raw : undefined;
  // Only known catalog slugs are passed on; anything else starts with no track selected.
  const track = slug ? getTrack(slug) : undefined;
  return <StartWizard key={track?.slug ?? "none"} initialTrackSlug={track?.slug} />;
}
