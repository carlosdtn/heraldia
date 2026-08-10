import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { LanguageToggle } from "@/components/i18n/language-toggle";
import { getServerTranslator } from "@/lib/i18n/server";
import {
  TESTER_ACCESS_COOKIE,
  testerAccessIsConfigured,
  testerAccessTokenIsValid,
} from "@/lib/security/tester-access";
import styles from "./tester-access.module.css";
import { TesterAccessForm } from "./tester-access-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslator();
  return {
    title: t("tester.metaTitle"),
    robots: { follow: false, index: false },
  };
}

export default async function TesterAccessPage() {
  if (!testerAccessIsConfigured()) notFound();
  const { t } = await getServerTranslator();
  const token = (await cookies()).get(TESTER_ACCESS_COOKIE)?.value;
  const active = token ? testerAccessTokenIsValid(token) : false;

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <span className={styles.eyebrow}>{t("tester.eyebrow")}</span>
          <LanguageToggle />
        </div>
        <h1>{t("tester.title")}</h1>
        <p className={styles.intro}>{t("tester.description")}</p>
        <TesterAccessForm initiallyActive={active} />
      </section>
    </main>
  );
}
