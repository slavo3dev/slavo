import type { Metadata } from "next";
import { JourneyWorkspace } from "@/components/Learning/workspace/JourneyWorkspace";

export const metadata: Metadata = { title: "My journey | Slavo.io", robots: { index: false, follow: false } };

export default function Page() {
  return <JourneyWorkspace />;
}
