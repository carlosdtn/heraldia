"use client";

import Image from "next/image";
import { useState } from "react";

import { useI18n } from "@/components/i18n/language-provider";
import { CountryFlag } from "@/components/ui/country-flag";
import type { MessageKey } from "@/lib/i18n/messages";
import { withContentLocale, withLocale } from "@/lib/i18n/url";
import type { GeneratedEmblem, ResearchItem } from "@/lib/schemas/generation";
import type { VisualBrief, VisualSymbol } from "@/lib/schemas/visual-brief";
import { emblemSharePath } from "@/lib/storage/emblem-url";

import styles from "./heraldia.module.css";

type EmblemState =
  | { status: "loading" }
  | { status: "ready"; emblem: GeneratedEmblem }
  | { status: "error"; message: string };

type Props = {
  item: Extract<ResearchItem, { status: "fulfilled" }>;
  emblem?: EmblemState;
  index: number;
  onRegenerate: () => void;
  onDownload: (emblem: GeneratedEmblem) => void;
  onShare: (emblem: GeneratedEmblem) => Promise<string | null>;
};

const CONFIDENCE_KEYS: Record<
  "high" | "medium" | "low" | "unknown",
  MessageKey
> = {
  high: "confidence.high",
  medium: "confidence.medium",
  low: "confidence.low",
  unknown: "confidence.unknown",
};

const EMBLEM_TYPE_KEYS: Record<VisualBrief["emblemType"], MessageKey> = {
  "heraldic-shield": "emblemType.heraldic-shield",
  seal: "emblemType.seal",
  medallion: "emblemType.medallion",
  "geometric-emblem": "emblemType.geometric-emblem",
  "textile-emblem": "emblemType.textile-emblem",
  "modern-family-mark": "emblemType.modern-family-mark",
};

const SYMBOL_CONTEXT_KEYS: Record<VisualSymbol["context"], MessageKey> = {
  "surname-origin": "symbolContext.surname-origin",
  "family-branch": "symbolContext.family-branch",
  "cultural-interpretation": "symbolContext.cultural-interpretation",
};

function placeLabel(
  place:
    | {
        country?: string | null;
        region?: string | null;
        provinceOrDepartment?: string | null;
        locality?: string | null;
      }
    | null
    | undefined,
  fallback: string,
) {
  return place
    ? [place.locality, place.provinceOrDepartment, place.region, place.country]
        .filter(Boolean)
        .join(", ")
    : fallback;
}

function Claim({
  label,
  value,
  confidence,
  explanation,
}: {
  label: string;
  value: string;
  confidence: keyof typeof CONFIDENCE_KEYS;
  explanation: string;
}) {
  const { t } = useI18n();
  return (
    <div className={styles.claim}>
      <div className={styles.claimHeading}>
        <span className={styles.eyebrowBurgundy}>{label}</span>
        <span className={`${styles.confidence} ${styles[confidence]}`}>
          {t(CONFIDENCE_KEYS[confidence])}
        </span>
      </div>
      <p>{value}</p>
      <small>{explanation}</small>
    </div>
  );
}

export function ResultPanel({
  item,
  emblem,
  index,
  onRegenerate,
  onDownload,
  onShare,
}: Props) {
  const { t } = useI18n();
  const [shareStatus, setShareStatus] = useState<
    "idle" | "sharing" | "copied" | "error"
  >("idle");
  const { research, visualBrief } = item;
  const imageUrl =
    emblem?.status === "ready"
      ? `data:image/png;base64,${emblem.emblem.imageBase64}`
      : undefined;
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

  async function share(emblem: GeneratedEmblem) {
    setShareStatus("sharing");
    try {
      const url = await onShare(emblem);
      if (!url) {
        setShareStatus("idle");
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        const input = document.createElement("textarea");
        input.value = url;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.append(input);
        input.select();
        const copied = document.execCommand("copy");
        input.remove();
        if (!copied) throw new Error("COPY_FAILED");
      }
      setShareStatus("copied");
      window.setTimeout(() => setShareStatus("idle"), 3000);
    } catch {
      setShareStatus("error");
    }
  }

  return (
    <article
      className={styles.resultPanel}
      style={{ animationDelay: `${index * 140}ms` }}
    >
      <header className={styles.resultHeader}>
        <h3>{research.surname}</h3>
        <div className={styles.resultMetaLine}>
          <span>
            <CountryFlag
              countryCode={research.probableOrigin.value?.countryCode}
              label={t("country.flag", {
                country:
                  research.probableOrigin.value?.country ??
                  t("common.notEstablished"),
              })}
            />
            {placeLabel(
              research.probableOrigin.value,
              t("common.notEstablished"),
            )}
          </span>
          <span className={styles.dot} />
          <span
            className={`${styles.confidence} ${styles[research.probableOrigin.confidence]}`}
          >
            {t(CONFIDENCE_KEYS[research.probableOrigin.confidence])}
          </span>
        </div>
        {item.slug ? (
          <a
            className={styles.canonicalLink}
            href={withContentLocale(
              withLocale(`/surname/${item.slug}`, item.locale),
              item.locale,
            )}
          >
            {t("result.viewSurname")}
          </a>
        ) : null}
      </header>

      <figure className={styles.emblemFigure}>
        <div
          className={`${styles.emblemFrame} ${emblem?.status === "loading" ? styles.emblemFrameGenerating : ""}`}
        >
          <div className={styles.innerFrame} />
          {imageUrl ? (
            <Image
              unoptimized
              width={302}
              height={302}
              className={styles.emblemImage}
              src={imageUrl}
              alt={`${t("result.originalEmblem")} — ${research.surname}`}
            />
          ) : (
            <div className={styles.emblemPlaceholder} aria-live="polite">
              {emblem?.status === "loading" ? (
                <>
                  <div className={styles.generationOrbit}>
                    <i />
                    <i />
                    <div className={styles.placeholderShield} />
                  </div>
                  <strong>{t("result.generating")}</strong>
                  <div className={styles.generationSteps}>
                    <span className={styles.generationStep}>
                      {t("result.composing")}
                    </span>
                    <span className={styles.generationStep}>
                      {t("result.paletteBalance")}
                    </span>
                    <span className={styles.generationStep}>
                      {t("result.rendering")}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.placeholderShield} />
                  <span>
                    {emblem?.status === "error"
                      ? emblem.message
                      : t("result.notGenerated")}
                  </span>
                </>
              )}
            </div>
          )}
          <span className={styles.imageCaption}>
            {t("result.originalEmblem")} ·{" "}
            {t(EMBLEM_TYPE_KEYS[visualBrief.emblemType])}
          </span>
        </div>
        <figcaption className={styles.figureActions}>
          <button
            className={styles.secondaryButton}
            type="button"
            disabled={emblem?.status !== "ready"}
            onClick={() =>
              emblem?.status === "ready" && onDownload(emblem.emblem)
            }
          >
            {t("result.download")}
          </button>
          <button
            className={styles.secondaryButton}
            type="button"
            disabled={emblem?.status === "loading"}
            onClick={onRegenerate}
          >
            {t("result.regenerate")}
          </button>
          {emblem?.status === "ready" && emblem.emblem.id ? (
            <a
              className={`${styles.primaryDarkButton} ${styles.shareAction}`}
              href={withContentLocale(
                withLocale(
                  emblemSharePath(research.surname, emblem.emblem.id),
                  emblem.emblem.locale,
                ),
                emblem.emblem.locale,
              )}
              target="_blank"
              rel="noreferrer"
            >
              {t("result.openShare")}
            </a>
          ) : (
            <button
              className={`${styles.primaryDarkButton} ${styles.shareAction}`}
              type="button"
              disabled={emblem?.status !== "ready" || shareStatus === "sharing"}
              onClick={() => emblem?.status === "ready" && share(emblem.emblem)}
            >
              {shareStatus === "sharing"
                ? t("result.creatingLink")
                : t("result.share")}
            </button>
          )}
        </figcaption>
        {shareStatus === "error" ? (
          <small className={styles.shareError}>{t("result.shareFailed")}</small>
        ) : null}
        {shareStatus === "copied" ? (
          <small className={styles.shareSuccess}>
            {t("result.linkCopied")}
          </small>
        ) : null}
      </figure>

      <div className={styles.claimGrid}>
        <Claim
          label={t("result.etymology")}
          value={research.etymology.value || t("common.noEvidence")}
          confidence={research.etymology.confidence}
          explanation={research.etymology.explanation}
        />
        <Claim
          label={t("result.probableOrigin")}
          value={placeLabel(
            research.probableOrigin.value,
            t("common.notEstablished"),
          )}
          confidence={research.probableOrigin.confidence}
          explanation={research.probableOrigin.explanation}
        />
        <Claim
          label={t("result.earliest")}
          value={
            research.earliestReference.value?.description ||
            t("common.noEvidence")
          }
          confidence={research.earliestReference.confidence}
          explanation={research.earliestReference.explanation}
        />
      </div>

      {research.familyBranch ? (
        <section>
          <span className={styles.eyebrow}>{t("result.familyBranch")}</span>
          <p className={styles.bodyCopy}>
            {placeLabel(
              research.familyBranch.place,
              t("common.notEstablished"),
            )}
            {research.familyBranch.approximatePeriod
              ? ` · ${research.familyBranch.approximatePeriod}`
              : ""}
          </p>
          <small className={styles.muted}>
            {research.familyBranch.explanation}
          </small>
        </section>
      ) : null}

      {research.variants.value?.length ? (
        <section>
          <span className={styles.eyebrow}>{t("result.variants")}</span>
          <div className={styles.pills}>
            {research.variants.value.map((variant) => (
              <span className={styles.pill} key={variant}>
                {variant}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <span className={styles.eyebrow}>{t("result.symbols")}</span>
        <div className={styles.symbolGrid}>
          {[...visualBrief.primarySymbols, ...visualBrief.secondarySymbols].map(
            (symbol, index) => (
              <div
                className={styles.symbolCard}
                key={`${symbol.name}-${index}`}
              >
                <span className={styles.symbolMark} />
                <strong>{symbol.name}</strong>
                <p>{symbol.meaning}</p>
                <small>{t(SYMBOL_CONTEXT_KEYS[symbol.context])}</small>
              </div>
            ),
          )}
        </div>
      </section>

      <section>
        <span className={styles.eyebrow}>{t("result.palette")}</span>
        <div className={styles.paletteList}>
          {visualBrief.colors.map((color) => (
            <div key={color.hex}>
              <span
                className={styles.swatch}
                style={{ background: color.hex }}
              />
              <strong>{color.name}</strong>
              <span>{color.meaning}</span>
            </div>
          ))}
        </div>
      </section>

      <blockquote className={styles.interpretation}>
        <p>“{visualBrief.rationale}”</p>
        <span className={styles.interpretationLabel}>
          {t("result.interpretation")}
        </span>
      </blockquote>

      {research.currentDistribution.length ? (
        <section>
          <span className={styles.eyebrow}>{t("result.distribution")}</span>
          <ul className={styles.notesList}>
            {research.currentDistribution.map((entry, index) => (
              <li
                key={`${placeLabel(entry.place, t("common.notEstablished"))}-${index}`}
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                <p>
                  {placeLabel(entry.place, t("common.notEstablished"))}
                  {entry.frequency ? ` — ${entry.frequency}` : ""}
                  {entry.referenceYear ? ` (${entry.referenceYear})` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {research.contradictions.length ? (
        <section className={styles.warningBox}>
          <span className={styles.eyebrowBurgundy}>
            {t("result.contradictions")}
          </span>
          {research.contradictions.map((contradiction) => (
            <p key={contradiction}>{contradiction}</p>
          ))}
        </section>
      ) : null}

      {research.heraldicReferences.length ? (
        <section>
          <span className={styles.eyebrow}>{t("result.heraldry")}</span>
          {research.heraldicReferences.map((reference, index) => (
            <div
              className={styles.referenceNote}
              key={`${reference.description}-${index}`}
            >
              <p>{reference.description}</p>
              <small>{reference.warning}</small>
            </div>
          ))}
        </section>
      ) : null}

      <section className={styles.sources}>
        <span className={styles.eyebrow}>{t("result.sources")}</span>
        <ul>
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
    </article>
  );
}
