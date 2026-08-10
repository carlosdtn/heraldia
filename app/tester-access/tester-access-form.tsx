"use client";

import { useState } from "react";

import { useI18n } from "@/components/i18n/language-provider";

import styles from "./tester-access.module.css";

type Props = {
  initiallyActive: boolean;
};

export function TesterAccessForm({ initiallyActive }: Props) {
  const { t } = useI18n();
  const [active, setActive] = useState(initiallyActive);
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState("");
  const [working, setWorking] = useState(false);

  async function enable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setError(null);
    try {
      const response = await fetch("/api/tester-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret }),
      });
      if (!response.ok) {
        setError(
          response.status === 429
            ? t("tester.error.rateLimit")
            : t("tester.error.enable"),
        );
        return;
      }
      setSecret("");
      setActive(true);
    } catch {
      setError(t("tester.error.enable"));
    } finally {
      setWorking(false);
    }
  }

  async function disable() {
    setWorking(true);
    setError(null);
    try {
      const response = await fetch("/api/tester-access", { method: "DELETE" });
      if (!response.ok) throw new Error("TESTER_ACCESS_DISABLE_FAILED");
      setActive(false);
    } catch {
      setError(t("tester.error.disable"));
    } finally {
      setWorking(false);
    }
  }

  if (active) {
    return (
      <div className={styles.status}>
        <span className={styles.statusDot} aria-hidden="true" />
        <p>{t("tester.active")}</p>
        <button disabled={working} onClick={disable} type="button">
          {working ? t("tester.disabling") : t("tester.disable")}
        </button>
        {error ? <p className={styles.error}>{error}</p> : null}
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={enable}>
      <label htmlFor="tester-secret">{t("tester.secretLabel")}</label>
      <input
        autoComplete="current-password"
        id="tester-secret"
        maxLength={512}
        name="tester-secret"
        onChange={(event) => setSecret(event.target.value)}
        required
        type="password"
        value={secret}
      />
      <button disabled={working || !secret} type="submit">
        {working ? t("tester.enabling") : t("tester.enable")}
      </button>
      {error ? <p className={styles.error}>{error}</p> : null}
    </form>
  );
}
