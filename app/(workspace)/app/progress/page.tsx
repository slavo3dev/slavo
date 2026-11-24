import type { Metadata } from "next";
import { ProgressWorkspace } from "@/components/Learning/workspace/ProgressWorkspace";

export const metadata: Metadata = { title: "Progress | Slavo.io", robots: { index: false, follow: false } };

export default function Page() {
  return <ProgressWorkspace />;
}
