import type { Metadata } from "next";
import { JournalWorkspace } from "@/components/Learning/workspace/JournalWorkspace";

export const metadata: Metadata = { title: "Learning journal | Slavo.io", robots: { index: false, follow: false } };

export default function Page() {
  return <JournalWorkspace />;
}
