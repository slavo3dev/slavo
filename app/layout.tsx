import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";
import { SpeedInsights } from "@vercel/speed-insights/next";

import "../styles/globals.css";

import { fontVariables } from "lib/fonts";
import { site } from "lib/site";
import { AppProviders } from "./providers";

/**
 * Root layout for App Router routes. It shares globals.css, the next/font
 * setup (lib/fonts.ts) and site metadata (lib/site.ts) with pages/_app.tsx,
 * so both routers render the same design system. Route groups add chrome:
 * (marketing) public pages, (onboarding) the focused /start flow, and
 * (workspace) the signed-in learning workspace.
 */
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.defaultTitle, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  manifest: site.manifest,
  icons: { icon: site.icon, apple: site.appleIcon },
  openGraph: {
    siteName: site.name,
    type: "website",
    title: site.defaultTitle,
    description: site.description,
    images: [{ url: site.ogImage, width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: site.defaultTitle, description: site.description, images: [site.ogImage] },
};

export const viewport: Viewport = {
  themeColor: site.themeColor,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const gaId = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS || "";
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <AppProviders>{children}</AppProviders>
        <SpeedInsights />
        {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
      </body>
    </html>
  );
}
