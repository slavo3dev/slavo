import type { Metadata } from "next";
import { TodayWorkspace } from "@/components/Learning/workspace/TodayWorkspace";

export const metadata: Metadata = { title: "Today | Slavo.io", robots: { index: false, follow: false } };

export default function Page() {
  return <TodayWorkspace />;
}
