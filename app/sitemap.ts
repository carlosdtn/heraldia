import type { MetadataRoute } from "next";
import { withContentLocale, withLocale } from "@/lib/i18n/url";
import { listSurnamePages } from "@/lib/research/surname-pages";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const surnamePages = await listSurnamePages();
  return [
    ...(["en", "es"] as const).map((locale) => ({
      url: `${siteUrl}${withLocale("/", locale)}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 1,
    })),
    ...surnamePages.map(({ slug, locale, updatedAt }) => ({
      url: `${siteUrl}${withContentLocale(
        withLocale(`/surname/${slug}`, locale),
        locale,
      )}`,
      lastModified: new Date(updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
