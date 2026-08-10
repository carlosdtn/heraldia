"use client";

import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/components/i18n/language-provider";
import type { ApiRequestError } from "@/lib/client/api-error";
import type { MessageKey } from "@/lib/i18n/messages";

import styles from "./rate-limit-modal.module.css";

const MESSAGE_KEYS: Record<string, MessageKey> = {
  DAILY_LIMIT: "rate.DAILY_LIMIT",
  COOLDOWN: "rate.COOLDOWN",
  CONCURRENT_LIMIT: "rate.CONCURRENT_LIMIT",
  RATE_LIMIT_UNAVAILABLE: "rate.RATE_LIMIT_UNAVAILABLE",
};

function durationLabel(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  if (minutes < 60)
    return remaining ? `${minutes}m ${remaining}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

export function RateLimitModal({
  error,
  onClose,
  returnFocus,
}: {
  error: ApiRequestError | null;
  onClose: () => void;
  returnFocus?: HTMLElement | null;
}) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [remaining, setRemaining] = useState(error?.retryAfterSeconds ?? 0);

  useEffect(() => {
    if (!error) return;
    setRemaining(error.retryAfterSeconds ?? 0);
    previousFocusRef.current =
      returnFocus ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab") {
        event.preventDefault();
        closeRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const timer = window.setInterval(
      () => setRemaining((current) => Math.max(0, current - 1)),
      1000,
    );
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.clearInterval(timer);
      previousFocusRef.current?.focus();
    };
  }, [error, onClose, returnFocus]);

  if (!error) return null;
  const messageKey = MESSAGE_KEYS[error.code] ?? "rate.RATE_LIMIT_UNAVAILABLE";

  return (
    <div className={styles.backdrop}>
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rate-limit-title"
        aria-describedby="rate-limit-description"
      >
        <span className={styles.eyebrow}>Heraldia</span>
        <h2 id="rate-limit-title">{t("rate.title")}</h2>
        <p id="rate-limit-description">{t(messageKey)}</p>
        {remaining > 0 ? (
          <strong>{t("rate.retry", { time: durationLabel(remaining) })}</strong>
        ) : null}
        <button ref={closeRef} type="button" onClick={onClose}>
          {t("rate.close")}
        </button>
      </section>
    </div>
  );
}
