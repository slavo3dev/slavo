import type { Metadata } from "next";
import { ReviewWorkspace } from "@/components/Learning/workspace/ReviewWorkspace";

export const metadata: Metadata = { title: "Review | Slavo.io", robots: { index: false, follow: false } };

export default function Page() {
  return <ReviewWorkspace />;
}
