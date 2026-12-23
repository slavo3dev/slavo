import { DM_Serif_Display, Geist, Geist_Mono } from "next/font/google";

/**
 * Premium Monochrome typography (docs/slavo-3.0/10-design-system.md), shared
 * by both routers. `variable` gives the App Router a class that defines the
 * CSS variables; pages/_app.tsx sets the same variables on :root.
 */
export const geistSans = Geist({ subsets: ["latin"], display: "swap", variable: "--font-geist-sans" });
export const geistMono = Geist_Mono({ subsets: ["latin"], display: "swap", variable: "--font-geist-mono" });
export const dmSerif = DM_Serif_Display({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-dm-serif" });

export const fontVariables = `${geistSans.variable} ${geistMono.variable} ${dmSerif.variable}`;
