import type { MetadataRoute } from "next";

import { listSurnamePages } from "@/lib/research/surname-pages";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";

// Only the home page for now. The canonical, indexable per-surname pages
// (e.g. /surname/[surname], sourced from the shared research cache) are
// tracked separately -- once they exist, they get enumerated here too.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const surnamePages = await listSurnamePages();
  return [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    ...surnamePages.map(({ slug, updatedAt }) => ({
      url: `${siteUrl}/surname/${slug}`,
      lastModified: new Date(updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
