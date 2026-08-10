import type { MetadataRoute } from "next";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";

// Only the home page for now. The canonical, indexable per-surname pages
// (e.g. /surname/[surname], sourced from the shared research cache) are
// tracked separately -- once they exist, they get enumerated here too.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
