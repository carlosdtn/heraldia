import Image from "next/image";

import type { GeneratedEmblem, ResearchItem } from "@/lib/schemas/generation";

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
};

const CONFIDENCE_LABELS = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Low confidence",
  unknown: "Unknown confidence",
};

function placeLabel(
  place?: {
    country?: string | null;
    region?: string | null;
    provinceOrDepartment?: string | null;
    locality?: string | null;
  } | null,
) {
  return place
    ? [place.locality, place.provinceOrDepartment, place.region, place.country]
        .filter(Boolean)
        .join(", ")
    : "Not established";
}

function Claim({
  label,
  value,
  confidence,
  explanation,
}: {
  label: string;
  value: string;
  confidence: keyof typeof CONFIDENCE_LABELS;
  explanation: string;
}) {
  return (
    <div className={styles.claim}>
      <div className={styles.claimHeading}>
        <span className={styles.eyebrowBurgundy}>{label}</span>
        <span className={`${styles.confidence} ${styles[confidence]}`}>
          {CONFIDENCE_LABELS[confidence]}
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
}: Props) {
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

  return (
    <article
      className={styles.resultPanel}
      style={{ animationDelay: `${index * 140}ms` }}
    >
      <header className={styles.resultHeader}>
        <h3>{research.surname}</h3>
        <div className={styles.resultMetaLine}>
          <span>{placeLabel(research.probableOrigin.value)}</span>
          <span className={styles.dot} />
          <span
            className={`${styles.confidence} ${styles[research.probableOrigin.confidence]}`}
          >
            {CONFIDENCE_LABELS[research.probableOrigin.confidence]}
          </span>
        </div>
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
              alt={`Original artistic emblem for ${research.surname}`}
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
                  <strong>Generating original emblem</strong>
                  <div className={styles.generationSteps}>
                    <span className={styles.generationStep}>
                      Composing symbols
                    </span>
                    <span className={styles.generationStep}>
                      Balancing the palette
                    </span>
                    <span className={styles.generationStep}>
                      Rendering the final artwork
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.placeholderShield} />
                  <span>
                    {emblem?.status === "error"
                      ? emblem.message
                      : "Emblem not generated"}
                  </span>
                </>
              )}
            </div>
          )}
          <span className={styles.imageCaption}>
            original emblem · {visualBrief.emblemType.replaceAll("-", " ")}
          </span>
        </div>
        <figcaption className={styles.figureActions}>
          <button
            className={styles.primaryDarkButton}
            type="button"
            disabled={emblem?.status !== "ready"}
            onClick={() =>
              emblem?.status === "ready" && onDownload(emblem.emblem)
            }
          >
            Download PNG
          </button>
          <button
            className={styles.secondaryButton}
            type="button"
            disabled={emblem?.status === "loading"}
            onClick={onRegenerate}
          >
            Create another version
          </button>
          {emblem?.status === "ready" && emblem.emblem.id ? (
            <a
              className={styles.secondaryButton}
              href={`/e/${emblem.emblem.id}`}
              target="_blank"
              rel="noreferrer"
            >
              Share
            </a>
          ) : null}
        </figcaption>
      </figure>

      <div className={styles.claimGrid}>
        <Claim
          label="Etymology"
          value={
            research.etymology.value || "No sufficient evidence was found."
          }
          confidence={research.etymology.confidence}
          explanation={research.etymology.explanation}
        />
        <Claim
          label="Probable origin"
          value={placeLabel(research.probableOrigin.value)}
          confidence={research.probableOrigin.confidence}
          explanation={research.probableOrigin.explanation}
        />
        <Claim
          label="Earliest reference found"
          value={
            research.earliestReference.value?.description ||
            "No sufficient evidence was found."
          }
          confidence={research.earliestReference.confidence}
          explanation={research.earliestReference.explanation}
        />
      </div>

      {research.familyBranch ? (
        <section>
          <span className={styles.eyebrow}>User-declared family branch</span>
          <p className={styles.bodyCopy}>
            {placeLabel(research.familyBranch.place)}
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
          <span className={styles.eyebrow}>Spelling variants</span>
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
        <span className={styles.eyebrow}>Suggested symbols</span>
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
                <small>{symbol.context.replaceAll("-", " ")}</small>
              </div>
            ),
          )}
        </div>
      </section>

      <section>
        <span className={styles.eyebrow}>Emblem palette</span>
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
          ARTISTIC INTERPRETATION
        </span>
      </blockquote>

      {research.currentDistribution.length ? (
        <section>
          <span className={styles.eyebrow}>Current distribution</span>
          <ul className={styles.notesList}>
            {research.currentDistribution.map((entry, index) => (
              <li key={`${placeLabel(entry.place)}-${index}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <p>
                  {placeLabel(entry.place)}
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
          <span className={styles.eyebrowBurgundy}>Source contradictions</span>
          {research.contradictions.map((contradiction) => (
            <p key={contradiction}>{contradiction}</p>
          ))}
        </section>
      ) : null}

      {research.heraldicReferences.length ? (
        <section>
          <span className={styles.eyebrow}>
            Lineage-specific heraldic references
          </span>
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
        <span className={styles.eyebrow}>Sources consulted</span>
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
