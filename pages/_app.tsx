import { useEffect, useMemo, useRef, useState } from "react";
import type { AppProps } from "next/app";
import { useRouter } from "next/router";
import Head from "next/head";

import { GoogleAnalytics } from "@next/third-parties/google";
import { SpeedInsights } from "@vercel/speed-insights/next";


import "../styles/globals.css";

import {
  Layout,
  MainNavigation,
  Footer,
} from "../components";
import { SmallRouteLoader } from "../components/SmallRouteLoader";

import VideoContext from "context/VideoContext";
import UserInfoContext from "context/UserInfoContext";
import { LearningPreviewProvider } from "context/LearningPreviewContext";

import { useSupabaseUser } from "lib/auth/useSupabaseUser";
import { dmSerif, geistMono, geistSans } from "lib/fonts";
import { site } from "lib/site";

// Shared with the App Router (app/layout.tsx) through lib/site.ts.
const SITE_URL = site.url;
const DEFAULT_TITLE = site.defaultTitle;
const DEFAULT_DESCRIPTION = site.description;

export default function MyApp({ Component, pageProps }: AppProps) {
  const router = useRouter();

  const { userInfo, setUserInfo } = useSupabaseUser();
  const [categories, setCategories] = useState<string[]>([]);
  const [videoLine, setVideoLine] = useState("channelOne");

  const [routeLoading, setRouteLoading] = useState(false);
  const routeTimerRef = useRef<NodeJS.Timeout | null>(null);

  const GA_TRACKING_ID =
    process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS || "";

  // ----------------------------------------------------
  // 1) Supabase session: see lib/auth/useSupabaseUser.ts
  // ----------------------------------------------------

  // ----------------------------------------------------
  // 2) Route Loading Indicator
  // ----------------------------------------------------
  useEffect(() => {
    const start = () => {
      routeTimerRef.current = setTimeout(
        () => setRouteLoading(true),
        200,
      );
    };

    const stop = () => {
      if (routeTimerRef.current) clearTimeout(routeTimerRef.current);
      setRouteLoading(false);
    };

    router.events.on("routeChangeStart", start);
    router.events.on("routeChangeComplete", stop);
    router.events.on("routeChangeError", stop);

    return () => {
      router.events.off("routeChangeStart", start);
      router.events.off("routeChangeComplete", stop);
      router.events.off("routeChangeError", stop);
    };
  }, [router.events]);

  // ----------------------------------------------------
  // 3) Fetch Categories Once
  // ----------------------------------------------------
  useEffect(() => {
    async function fetchCategories() {
      try {
        const res = await fetch("/api/categories");
        if (!res.ok) throw new Error("Failed to fetch categories");
        const data = await res.json();
        setCategories(data);
      } catch (err) {
        console.error("Error fetching categories:", err);
      }
    }

    fetchCategories();
  }, []);

  // ----------------------------------------------------
  // 4) Memoized Context Values
  // ----------------------------------------------------
  const userInfoValue = useMemo(
    () => ({ userInfo, setUserInfo }),
    [userInfo],
  );
  const videoValue = useMemo(
    () => ({ videoLine, setVideoLine }),
    [videoLine],
  );

  // ----------------------------------------------------
  // Canonical (strip query/hash so it stays clean)
  // ----------------------------------------------------
  const path = router.asPath.split("?")[0].split("#")[0];
  const canonical = `${SITE_URL}${path === "/" ? "" : path}`;

  return (
    <>
      {/* Global SEO defaults (pages can override with their own <Head>) */}
      <Head>
        <title>{DEFAULT_TITLE}</title>
        <meta name="description" content={DEFAULT_DESCRIPTION} />

        <link rel="canonical" href={canonical} />

        {/* Open Graph */}
        <meta property="og:site_name" content={site.name} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={DEFAULT_TITLE} />
        <meta
          property="og:description"
          content={DEFAULT_DESCRIPTION}
        />
        <meta
          property="og:image"
          content={`${SITE_URL}/og-image.png`}
        />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={DEFAULT_TITLE} />
        <meta
          name="twitter:description"
          content={DEFAULT_DESCRIPTION}
        />
        <meta
          name="twitter:image"
          content={`${SITE_URL}/og-image.png`}
        />
      </Head>

      {/* Font variables live on :root so portals and modals inherit them too. */}
      <style jsx global>{`
        :root {
          --font-geist-sans: ${geistSans.style.fontFamily};
          --font-geist-mono: ${geistMono.style.fontFamily};
          --font-dm-serif: ${dmSerif.style.fontFamily};
        }
      `}</style>

      {routeLoading && <SmallRouteLoader />}

      <UserInfoContext.Provider value={userInfoValue}>
        <LearningPreviewProvider key={userInfo?.id ?? "guest"}>
        <VideoContext.Provider value={videoValue}>
          <Layout>
            <MainNavigation categories={categories} />
            <Component {...pageProps} />
            <SpeedInsights />
            <Footer />
          </Layout>


          {/* GA */}
          {GA_TRACKING_ID ? (
            <GoogleAnalytics gaId={GA_TRACKING_ID} />
          ) : null}
        </VideoContext.Provider>
        </LearningPreviewProvider>
      </UserInfoContext.Provider>
    </>
  );
}
