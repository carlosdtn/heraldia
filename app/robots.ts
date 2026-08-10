import type { MetadataRoute } from "next";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Personal share links: each generation makes its own row, so
        // crawling them by default would fill the index with near-duplicate
        // pages for the same surname. See app/e/[id]/page.tsx's robots
        // metadata for the matching per-page noindex.
        disallow: "/e/",
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
