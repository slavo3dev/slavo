import type { Metadata } from "next";
import { MentorWorkspace } from "@/components/Learning/workspace/MentorWorkspace";

export const metadata: Metadata = { title: "Mentor reviews | Slavo.io", robots: { index: false, follow: false } };

export default function Page() {
  return <MentorWorkspace />;
}
