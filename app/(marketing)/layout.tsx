import type { ReactNode } from "react";
import { MarketingChrome } from "@/components/app-shell/MarketingChrome";

/** Public pages: navigation, page content, footer. */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return <MarketingChrome>{children}</MarketingChrome>;
}
