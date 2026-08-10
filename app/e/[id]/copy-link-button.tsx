"use client";

import { useState } from "react";

import { useI18n } from "@/components/i18n/language-provider";

import styles from "./emblem-page.module.css";

export function CopyLinkButton({ url }: { url: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button className={styles.secondaryButton} type="button" onClick={copy}>
      {copied ? t("emblem.copied") : t("emblem.copy")}
    </button>
  );
}
