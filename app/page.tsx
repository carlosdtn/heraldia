import type { Metadata } from "next";
import { cookies } from "next/headers";

import { HeraldiaApp } from "@/components/heraldia/heraldia-app";
import { getServerTranslator } from "@/lib/i18n/server";
import { withLocale } from "@/lib/i18n/url";
import {
  TESTER_ACCESS_COOKIE,
  testerAccessTokenIsValid,
} from "@/lib/security/tester-access";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getServerTranslator();
  const canonical = `${siteUrl}${withLocale("/", locale)}`;
  return {
    alternates: {
      canonical,
      languages: {
        en: `${siteUrl}${withLocale("/", "en")}`,
        es: `${siteUrl}${withLocale("/", "es")}`,
      },
    },
    openGraph: { url: canonical },
  };
}

export default async function Home() {
  const token = (await cookies()).get(TESTER_ACCESS_COOKIE)?.value;
  return (
    <HeraldiaApp
      testerAccessActive={Boolean(token && testerAccessTokenIsValid(token))}
    />
  );
}
