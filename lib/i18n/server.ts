import "server-only";

import { cookies } from "next/headers";

import { isLocale, type Locale, translate } from "@/lib/i18n/messages";

export async function getServerLocale(): Promise<Locale> {
  const value = (await cookies()).get("heraldia-locale")?.value;
  return isLocale(value) ? value : "en";
}

export async function getServerTranslator() {
  const locale = await getServerLocale();
  return {
    locale,
    t: (
      key: Parameters<typeof translate>[1],
      values?: Parameters<typeof translate>[2],
    ) => translate(locale, key, values),
  };
}
