import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { Archivo, EB_Garamond, IBM_Plex_Mono } from "next/font/google";

import { LanguageProvider } from "@/components/i18n/language-provider";
import { getServerTranslator } from "@/lib/i18n/server";

import "leaflet/dist/leaflet.css";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
const garamond = EB_Garamond({
  subsets: ["latin"],
  variable: "--font-garamond",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: "400",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslator();
  const title = t("meta.title");
  const description = t("meta.description");
  return {
    metadataBase: new URL(siteUrl),
    title,
    description,
    openGraph: {
      title,
      description,
      url: siteUrl,
      siteName: "Heraldia",
      type: "website",
    },
    twitter: { card: "summary_large_image", title: "Heraldia", description },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { locale } = await getServerTranslator();
  return (
    <html lang={locale}>
      <body
        className={`${archivo.variable} ${garamond.variable} ${mono.variable}`}
      >
        <LanguageProvider initialLocale={locale}>{children}</LanguageProvider>
        <Analytics />
      </body>
    </html>
  );
}
