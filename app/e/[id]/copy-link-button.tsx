"use client";

import { useState } from "react";

import styles from "./emblem-page.module.css";

export function CopyLinkButton({ url }: { url: string }) {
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
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}
