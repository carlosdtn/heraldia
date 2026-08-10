"use client";

import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/components/i18n/language-provider";
import type { GeneratedEmblem } from "@/lib/schemas/generation";

import styles from "./share-ready-modal.module.css";

type Status = "idle" | "creating" | "created" | "error";

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const input = document.createElement("textarea");
    input.value = value;
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.append(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) throw new Error("COPY_FAILED");
  }
}

export function ShareReadyModal({
  emblem,
  onClose,
  onCreateLink,
}: {
  emblem: GeneratedEmblem;
  onClose: () => void;
  onCreateLink: (emblem: GeneratedEmblem) => Promise<string | null>;
}) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [url, setUrl] = useState<string | null>(null);
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setCanNativeShare(typeof navigator.share === "function");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    primaryRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab") return;
      const controls = dialogRef.current?.querySelectorAll<HTMLElement>(
        "button:not([disabled]), a[href]",
      );
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [onClose]);

  async function createLink() {
    setStatus("creating");
    try {
      const createdUrl = await onCreateLink(emblem);
      if (!createdUrl) {
        onClose();
        return;
      }
      await copyText(createdUrl);
      setUrl(createdUrl);
      setStatus("created");
    } catch {
      setStatus("error");
    }
  }

  async function copyAgain() {
    if (!url) return;
    try {
      await copyText(url);
      setStatus("created");
    } catch {
      setStatus("error");
    }
  }

  async function shareNow() {
    if (!url || !navigator.share) return;
    try {
      await navigator.share({
        title: `${emblem.surname} — Heraldia`,
        text: t("shareReady.nativeText", { surname: emblem.surname }),
        url,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setStatus("error");
    }
  }

  return (
    <div className={styles.backdrop}>
      <section
        ref={dialogRef}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-ready-title"
        aria-describedby="share-ready-description"
      >
        <button
          className={styles.closeButton}
          type="button"
          aria-label={t("shareReady.close")}
          onClick={onClose}
        >
          ×
        </button>
        <span className={styles.eyebrow}>Heraldia</span>
        <h2 id="share-ready-title">{t("shareReady.title")}</h2>
        <p id="share-ready-description">
          {status === "created"
            ? t("shareReady.copied")
            : t("shareReady.description")}
        </p>
        {status === "idle" || status === "creating" || status === "error" ? (
          <div className={styles.actions}>
            <button
              ref={primaryRef}
              className={styles.primaryButton}
              type="button"
              disabled={status === "creating"}
              onClick={createLink}
            >
              {status === "creating"
                ? t("shareReady.creating")
                : t("shareReady.createAndCopy")}
            </button>
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={onClose}
            >
              {t("shareReady.notNow")}
            </button>
          </div>
        ) : null}
        {status === "created" && url ? (
          <div className={styles.actions}>
            {canNativeShare ? (
              <button
                ref={primaryRef}
                className={styles.primaryButton}
                type="button"
                onClick={shareNow}
              >
                {t("shareReady.shareNow")}
              </button>
            ) : null}
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={copyAgain}
            >
              {t("shareReady.copyAgain")}
            </button>
            <a
              className={styles.secondaryButton}
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              {t("shareReady.openPage")}
            </a>
          </div>
        ) : null}
        {status === "error" ? (
          <small className={styles.error}>{t("shareReady.failed")}</small>
        ) : null}
        <small className={styles.privacy}>{t("shareReady.privacy")}</small>
      </section>
    </div>
  );
}
