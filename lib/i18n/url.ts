import type { Locale } from "@/lib/i18n/messages";

export function withLocale(path: string, locale: Locale) {
  const url = new URL(path, "https://heraldia.local");
  url.searchParams.set("lang", locale);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function withContentLocale(path: string, locale: Locale) {
  const url = new URL(path, "https://heraldia.local");
  url.searchParams.set("content", locale);
  return `${url.pathname}${url.search}${url.hash}`;
}
