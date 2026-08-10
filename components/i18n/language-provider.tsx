"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  isLocale,
  type Locale,
  type MessageKey,
  translate,
} from "@/lib/i18n/messages";

type I18nValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nValue | null>(null);
const STORAGE_KEY = "heraldia:locale";

async function persistServerLocale(locale: Locale) {
  await fetch("/api/locale", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale }),
  });
}

export function LanguageProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState(initialLocale);

  useEffect(() => {
    const url = new URL(window.location.href);
    const requested = url.searchParams.get("lang");
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const preferred = isLocale(requested)
      ? requested
      : isLocale(stored)
        ? stored
        : locale;

    if (!isLocale(requested)) {
      url.searchParams.set("lang", preferred);
      window.history.replaceState(null, "", url);
    }
    if (preferred !== locale) {
      setLocaleState(preferred);
      document.documentElement.lang = preferred;
      window.localStorage.setItem(STORAGE_KEY, preferred);
      void persistServerLocale(preferred).finally(() => router.refresh());
    }
  }, [locale, router]);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      setLocale(nextLocale) {
        setLocaleState(nextLocale);
        document.documentElement.lang = nextLocale;
        window.localStorage.setItem(STORAGE_KEY, nextLocale);
        const url = new URL(window.location.href);
        url.searchParams.set("lang", nextLocale);
        window.history.replaceState(null, "", url);
        void persistServerLocale(nextLocale).finally(() => router.refresh());
      },
      t(key, values) {
        return translate(locale, key, values);
      },
    }),
    [locale, router],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("MISSING_LANGUAGE_PROVIDER");
  return value;
}
