import Link from "next/link";
import type { ReactNode } from "react";

import { CountryFlag } from "@/components/ui/country-flag";
import type { Locale, MessageKey } from "@/lib/i18n/messages";
import { withContentLocale, withLocale } from "@/lib/i18n/url";
import type {
  Confidence,
  GeographicPlace,
  SurnameResearch,
} from "@/lib/schemas/research";

import styles from "./emblem-page.module.css";

type Translate = (
  key: MessageKey,
  values?: Record<string, string | number>,
) => string;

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

function Claim({
  confidence,
  explanation,
  label,
  t,
  value,
}: {
  confidence: Confidence;
  explanation: string;
  label: string;
  t: Translate;
  value: ReactNode;
}) {
  return (
    <article className={styles.researchClaim}>
      <div className={styles.researchClaimHeading}>
        <h3>{label}</h3>
        <span data-confidence={confidence}>
          {t(CONFIDENCE_KEYS[confidence])}
        </span>
      </div>
      <p>{value}</p>
      <small>{explanation}</small>
    </article>
  );
}

export function ResearchDetails({
  contentLocale,
  locale,
  research,
  slug,
  t,
}: {
  contentLocale: Locale;
  locale: Locale;
  research: SurnameResearch;
  slug: string;
  t: Translate;
}) {
  const notEstablished = t("common.notEstablished");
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

  return (
    <section className={styles.researchDetails}>
      <header className={styles.researchHeader}>
        <span>{t("emblem.surnameHistory")}</span>
        <h2>{research.surname}</h2>
        <p>{research.researchSummary}</p>
        <Link
          href={withContentLocale(
            withLocale(`/surname/${slug}`, locale),
            contentLocale,
          )}
        >
          {t("result.viewSurname")}
        </Link>
      </header>

      <div className={styles.researchClaimGrid}>
        <Claim
          label={t("result.etymology")}
          value={research.etymology.value ?? notEstablished}
          confidence={research.etymology.confidence}
          explanation={research.etymology.explanation}
          t={t}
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
          explanation={research.probableOrigin.explanation}
          t={t}
        />
        <Claim
          label={t("result.earliest")}
          value={
            research.earliestReference.value?.description ?? notEstablished
          }
          confidence={research.earliestReference.confidence}
          explanation={research.earliestReference.explanation}
          t={t}
        />
      </div>

      {research.variants.value?.length ? (
        <section className={styles.researchSection}>
          <span className={styles.eyebrow}>{t("result.variants")}</span>
          <div className={styles.researchPills}>
            {research.variants.value.map((variant) => (
              <span key={variant}>{variant}</span>
            ))}
          </div>
        </section>
      ) : null}

      {research.currentDistribution.length ? (
        <section className={styles.researchSection}>
          <span className={styles.eyebrow}>{t("result.distribution")}</span>
          <ul className={styles.researchDistribution}>
            {research.currentDistribution.map((entry, index) => (
              <li key={`${entry.source.url}-${index}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <p>
                  <CountryFlag
                    countryCode={entry.place.countryCode}
                    label={t("country.flag", {
                      country: entry.place.country ?? notEstablished,
                    })}
                  />
                  {placeLabel(entry.place, notEstablished)}
                  {entry.frequency ? ` — ${entry.frequency}` : ""}
                  {entry.referenceYear ? ` (${entry.referenceYear})` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {research.contradictions.length ? (
        <section className={styles.researchWarning}>
          <span className={styles.eyebrow}>{t("result.contradictions")}</span>
          {research.contradictions.map((contradiction) => (
            <p key={contradiction}>{contradiction}</p>
          ))}
        </section>
      ) : null}

      {research.heraldicReferences.length ? (
        <section className={styles.researchSection}>
          <span className={styles.eyebrow}>{t("result.heraldry")}</span>
          {research.heraldicReferences.map((reference, index) => (
            <article
              className={styles.researchReference}
              key={`${reference.description}-${index}`}
            >
              <p>{reference.description}</p>
              <small>{reference.warning}</small>
            </article>
          ))}
        </section>
      ) : null}

      {sources.size ? (
        <section className={styles.researchSection}>
          <span className={styles.eyebrow}>{t("result.sources")}</span>
          <ul className={styles.researchSources}>
            {[...sources.values()].map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
                {source.publisher ? <span> · {source.publisher}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
