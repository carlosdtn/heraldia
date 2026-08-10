"use client";

import { useI18n } from "@/components/i18n/language-provider";

import styles from "./language-toggle.module.css";

export function LanguageToggle() {
  const { locale, setLocale, t } = useI18n();
  return (
    <fieldset className={styles.toggle}>
      <legend className={styles.legend}>{t("language.label")}</legend>
      {(["en", "es"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={locale === option}
          aria-label={t(`language.${option}`)}
          onClick={() => setLocale(option)}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </fieldset>
  );
}
