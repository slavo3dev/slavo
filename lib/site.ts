/** Shared site metadata for both routers (pages/_app.tsx and app/layout.tsx). */
export const site = {
  url: "https://www.slavo.io",
  name: "Slavo.io",
  /** Brand philosophy, positioning and core message (docs/slavo-3.0/01-product-vision.md §1). */
  philosophy: "Never Stop Learning",
  positioning: "Education for the future of work",
  message: "Master technology. Build your future. Live on your own terms.",
  defaultTitle: "Slavo.io | Education for the future of work",
  description:
    "Personalized learning for technical and non-technical professionals: AI, software engineering, automation and remote careers. Never stop learning.",
  ogImage: "/og-image.png",
  themeColor: "#F7F9FC",
  manifest: "/manifest.json",
  icon: "/prototypenext.svg",
  appleIcon: "/images/icons/s3-mini-logo.png",
} as const;

export const absoluteUrl = (path: string) => `${site.url}${path === "/" ? "" : path}`;
