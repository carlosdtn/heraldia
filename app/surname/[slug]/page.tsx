import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { OriginMap } from "@/app/e/[id]/origin-map";
import { LanguageToggle } from "@/components/i18n/language-toggle";
import { CountryFlag } from "@/components/ui/country-flag";
import { isLocale, type Locale, type MessageKey } from "@/lib/i18n/messages";
import { getServerTranslator } from "@/lib/i18n/server";
import { withContentLocale, withLocale } from "@/lib/i18n/url";
import { getSurnamePage } from "@/lib/research/surname-pages";
import type { Confidence, GeographicPlace } from "@/lib/schemas/research";

import styles from "./surname-page.module.css";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ content?: string | string[] }>;
};

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";

const CONFIDENCE_KEYS: Record<Confidence, MessageKey> = {
  high: "confidence.high",
  medium: "confidence.medium",
  low: "confidence.low",
  unknown: "confidence.unknown",
};

function placeLabel(
  place: GeographicPlace | null | undefined,
  fallback: string,
) {
  if (!place) return fallback;
  return [
    place.locality,
    place.provinceOrDepartment,
    place.region,
    place.country,
  ]
    .filter(Boolean)
    .join(", ");
}

function contentLocale(value: string | string[] | undefined, fallback: Locale) {
  return typeof value === "string" && isLocale(value) ? value : fallback;
}

function localizedContentUrl(path: string, locale: Locale) {
  return withContentLocale(withLocale(path, locale), locale);
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { locale, t } = await getServerTranslator();
  const { slug } = await params;
  const requestedContentLocale = contentLocale(
    (await searchParams).content,
    locale,
  );
  const page = await getSurnamePage(slug, requestedContentLocale);
  if (!page) return { title: t("surname.notFoundTitle") };
  const title = t("surname.metaTitle", { surname: page.displaySurname });
  const description =
    page.research?.researchSummary ??
    t("surname.metaDescription", { surname: page.displaySurname });
  const path = `/surname/${page.slug}`;
  const url = `${siteUrl}${localizedContentUrl(path, requestedContentLocale)}`;
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: {
        en: `${siteUrl}${localizedContentUrl(path, "en")}`,
        es: `${siteUrl}${localizedContentUrl(path, "es")}`,
      },
    },
    robots: page.research
      ? { index: true, follow: true }
      : { index: false, follow: true },
    openGraph: { title, description, url, type: "article" },
    twitter: { card: "summary_large_image", title, description },
  };
}

function Claim({
  label,
  value,
  confidence,
  confidenceLabel,
  explanation,
}: {
  label: string;
  value: ReactNode;
  confidence: Confidence;
  confidenceLabel: string;
  explanation: string;
}) {
  return (
    <article className={styles.claim}>
      <div className={styles.claimHeading}>
        <h2>{label}</h2>
        <span className={styles.confidence} data-confidence={confidence}>
          {confidenceLabel}
        </span>
      </div>
      <p>{value}</p>
      <small>{explanation}</small>
    </article>
  );
}

export default async function SurnamePage({ params, searchParams }: Props) {
  const { locale, t } = await getServerTranslator();
  const { slug } = await params;
  const requestedContentLocale = contentLocale(
    (await searchParams).content,
    locale,
  );
  const page = await getSurnamePage(slug, requestedContentLocale);
  if (!page) notFound();
  const research = page.research;

  if (!research) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <header className={styles.pageHeader}>
            <Link className={styles.brand} href={withLocale("/", locale)}>
              Heraldia
            </Link>
            <LanguageToggle />
          </header>
          <section className={styles.emptyState}>
            <span>{t("surname.archive")}</span>
            <h1>{page.displaySurname}</h1>
            <p>{t("surname.empty")}</p>
            <Link
              className={styles.primaryButton}
              href={withLocale("/", locale)}
            >
              {t("surname.research")}
            </Link>
          </section>
        </div>
      </main>
    );
  }

  const sources = new Map<
    string,
    { title: string; url: string; publisher?: string | null }
  >();
  for (const claim of [
    research.variants,
    research.linguisticOrigin,
    research.surnameType,
    research.etymology,
    research.probableOrigin,
    research.earliestReference,
    research.migrationNotes,
    research.culturalContext,
  ]) {
    for (const source of claim.sources) sources.set(source.url, source);
  }
  for (const entry of research.currentDistribution)
    sources.set(entry.source.url, entry.source);
  for (const reference of research.heraldicReferences) {
    for (const source of reference.sources) sources.set(source.url, source);
  }

  const reviewedAt = page.researchCreatedAt
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(page.researchCreatedAt))
    : null;
  const notEstablished = t("common.notEstablished");

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.pageHeader}>
          <Link className={styles.brand} href={withLocale("/", locale)}>
            Heraldia
          </Link>
          <LanguageToggle />
        </header>

        <header className={styles.hero}>
          <span>{t("surname.archive")}</span>
          <h1>{page.displaySurname}</h1>
          <p>{research.researchSummary}</p>
          {reviewedAt ? (
            <small>{t("surname.reviewed", { date: reviewedAt })}</small>
          ) : null}
        </header>

        <section className={styles.claimGrid}>
          <Claim
            label={t("result.etymology")}
            value={research.etymology.value ?? notEstablished}
            confidence={research.etymology.confidence}
            confidenceLabel={t(CONFIDENCE_KEYS[research.etymology.confidence])}
            explanation={research.etymology.explanation}
          />
          <Claim
            label={t("result.probableOrigin")}
            value={
              <span>
                <CountryFlag
                  countryCode={research.probableOrigin.value?.countryCode}
                  label={t("country.flag", {
                    country:
                      research.probableOrigin.value?.country ?? notEstablished,
                  })}
                />
                {placeLabel(research.probableOrigin.value, notEstablished)}
              </span>
            }
            confidence={research.probableOrigin.confidence}
            confidenceLabel={t(
              CONFIDENCE_KEYS[research.probableOrigin.confidence],
            )}
            explanation={research.probableOrigin.explanation}
          />
          <Claim
            label={t("result.earliest")}
            value={
              research.earliestReference.value?.description ?? notEstablished
            }
            confidence={research.earliestReference.confidence}
            confidenceLabel={t(
              CONFIDENCE_KEYS[research.earliestReference.confidence],
            )}
            explanation={research.earliestReference.explanation}
          />
        </section>

        {research.probableOrigin.value?.coordinates ? (
          <section className={styles.section}>
            <span className={styles.eyebrow}>{t("result.probableOrigin")}</span>
            <OriginMap region={research.probableOrigin.value} />
          </section>
        ) : null}

        {research.variants.value?.length ? (
          <section className={styles.section}>
            <span className={styles.eyebrow}>{t("result.variants")}</span>
            <div className={styles.pills}>
              {research.variants.value.map((variant) => (
                <span key={variant}>{variant}</span>
              ))}
            </div>
          </section>
        ) : null}

        {research.currentDistribution.length ? (
          <section className={styles.section}>
            <span className={styles.eyebrow}>
              {t("surname.modernDistribution")}
            </span>
            <ul className={styles.distribution}>
              {research.currentDistribution.map((entry) => {
                const place = placeLabel(entry.place, notEstablished);
                return (
                  <li key={`${entry.source.url}-${place}`}>
                    <strong>
                      <CountryFlag
                        countryCode={entry.place.countryCode}
                        label={t("country.flag", {
                          country: entry.place.country ?? notEstablished,
                        })}
                      />
                      {place}
                    </strong>
                    <span>
                      {[entry.frequency, entry.referenceYear]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <section className={styles.section}>
          <span className={styles.eyebrow}>{t("surname.sources")}</span>
          <ul className={styles.sources}>
            {[...sources.values()].map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
                {source.publisher ? ` — ${source.publisher}` : ""}
              </li>
            ))}
          </ul>
        </section>

        <div className={styles.actions}>
          <Link className={styles.primaryButton} href={withLocale("/", locale)}>
            {t("surname.createEmblem")}
          </Link>
        </div>

        <p className={styles.disclaimer}>{t("surname.disclaimer")}</p>
      </div>
    </main>
  );
}
