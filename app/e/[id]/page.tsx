import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { LanguageToggle } from "@/components/i18n/language-toggle";
import { SiteFooter } from "@/components/site-footer";
import { CountryFlag } from "@/components/ui/country-flag";
import { isLocale, type MessageKey } from "@/lib/i18n/messages";
import { getServerTranslator } from "@/lib/i18n/server";
import { withContentLocale, withLocale } from "@/lib/i18n/url";
import { getSurnamePageByNormalizedSurname } from "@/lib/research/surname-pages";
import { normalizeSurnameForSearch, STYLE_LABELS } from "@/lib/schemas/input";
import type { VisualBrief } from "@/lib/schemas/visual-brief";
import { getEmblem } from "@/lib/storage/emblem-store";
import { emblemIdFromParam, emblemSharePath } from "@/lib/storage/emblem-url";
import { EmblemInspector } from "./emblem-inspector";
import styles from "./emblem-page.module.css";
import { OriginMap } from "./origin-map";
import { ResearchDetails } from "./research-details";
import { ShareActions } from "./share-actions";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ content?: string | string[] }>;
};

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";

const STYLE_MESSAGE_KEYS: Record<string, MessageKey> = {
  "traditional-heraldic": "style.traditional-heraldic",
  "iberian-medieval": "style.iberian-medieval",
  "contemporary-minimal": "style.contemporary-minimal",
  "epic-fantasy": "style.epic-fantasy",
};

const EMBLEM_TYPE_KEYS: Record<VisualBrief["emblemType"], MessageKey> = {
  "heraldic-shield": "emblemType.heraldic-shield",
  seal: "emblemType.seal",
  medallion: "emblemType.medallion",
  "geometric-emblem": "emblemType.geometric-emblem",
  "textile-emblem": "emblemType.textile-emblem",
  "modern-family-mark": "emblemType.modern-family-mark",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, t } = await getServerTranslator();
  const { id } = await params;
  const emblemId = emblemIdFromParam(id);
  const emblem = emblemId ? await getEmblem(emblemId) : null;
  if (!emblem) return { title: t("emblem.notFoundTitle") };

  const style = STYLE_MESSAGE_KEYS[emblem.style]
    ? t(STYLE_MESSAGE_KEYS[emblem.style])
    : emblem.style;
  const title = `${emblem.surname} — ${t("emblem.title")}`;
  const description = t("emblem.metaDescription", {
    style,
    surname: emblem.surname,
  });
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${siteUrl}${withLocale(emblemSharePath(emblem.surname, emblem.id), locale)}`,
      type: "article",
    },
    // Metadata fields are shallow-merged with the parent layout, so `card`
    // must be repeated here or it silently reverts to Next's "summary"
    // default instead of inheriting layout.tsx's "summary_large_image".
    twitter: { card: "summary_large_image", title, description },
    // A personal share link, not SEO content: each generation makes its own
    // row, so indexing these by default would put near-duplicate pages for
    // the same surname in search results. A canonical, deduplicated page per
    // surname is the intended SEO surface (tracked separately).
    robots: { index: false, follow: false },
  };
}

export default async function EmblemPage({ params, searchParams }: Props) {
  const { locale, t } = await getServerTranslator();
  const { id } = await params;
  const emblemId = emblemIdFromParam(id);
  const emblem = emblemId ? await getEmblem(emblemId) : null;
  if (!emblem) notFound();

  const sharePath = emblemSharePath(emblem.surname, emblem.id);
  const requestedContentLocale = (await searchParams).content;
  const hasRequestedContentLocale =
    typeof requestedContentLocale === "string" &&
    isLocale(requestedContentLocale);
  const legacyContentLocale =
    typeof requestedContentLocale === "string" &&
    isLocale(requestedContentLocale)
      ? requestedContentLocale
      : locale;
  const contentLocale = emblem.content_locale ?? legacyContentLocale;
  const localizedSharePath = withContentLocale(
    withLocale(sharePath, locale),
    contentLocale,
  );
  if (
    `/e/${id}` !== sharePath ||
    (!emblem.content_locale && !hasRequestedContentLocale)
  ) {
    permanentRedirect(localizedSharePath);
  }

  const { visual_brief: brief } = emblem;
  const surnamePage = await getSurnamePageByNormalizedSurname(
    normalizeSurnameForSearch(emblem.surname),
    contentLocale,
  );
  const symbols = [...brief.primarySymbols, ...brief.secondarySymbols];
  const shareUrl = `${siteUrl}${localizedSharePath}`;

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.pageHeader}>
          <Link className={styles.brand} href={withLocale("/", locale)}>
            Heraldia
          </Link>
          <LanguageToggle />
        </header>

        <div className={styles.card}>
          <figure className={styles.figure}>
            <EmblemInspector
              autoRotateLabel={t("emblem.autoRotate")}
              backLabel={t("result.originalEmblem")}
              emblemType={brief.emblemType}
              fallbackEdgeColor={brief.colors[0]?.hex ?? "#6e2634"}
              imageAlt={`${t("result.originalEmblem")} — ${emblem.surname}`}
              imageUrl={`/api/emblem/${emblem.id}`}
              interactionLabel={t("emblem.inspectLabel", {
                surname: emblem.surname,
              })}
              interactionHint={t("emblem.inspectHint")}
              rotateLeftLabel={t("emblem.rotateLeft")}
              rotateRightLabel={t("emblem.rotateRight")}
              surname={emblem.surname}
              zoomInLabel={t("emblem.zoomIn")}
              zoomOutLabel={t("emblem.zoomOut")}
            />
            <figcaption className={styles.caption}>
              {t("result.originalEmblem")} ·{" "}
              {t(EMBLEM_TYPE_KEYS[brief.emblemType])}
            </figcaption>
          </figure>

          <span className={styles.styleLabel}>
            {STYLE_MESSAGE_KEYS[emblem.style]
              ? t(STYLE_MESSAGE_KEYS[emblem.style])
              : (STYLE_LABELS[emblem.style as keyof typeof STYLE_LABELS] ??
                emblem.style)}
          </span>
          <h1 className={styles.title}>{emblem.surname}</h1>

          <blockquote className={styles.rationale}>
            “{brief.rationale}”
          </blockquote>

          {brief.region ? (
            <section className={styles.section}>
              <span className={styles.eyebrow}>
                {t("result.probableOrigin")}
              </span>
              {brief.region.country ? (
                <p className={styles.originCountry}>
                  <CountryFlag
                    countryCode={brief.region.countryCode}
                    label={t("country.flag", {
                      country: brief.region.country,
                    })}
                  />
                  {brief.region.country}
                </p>
              ) : null}
              <OriginMap region={brief.region} />
            </section>
          ) : null}

          {brief.colors.length ? (
            <section className={styles.section}>
              <span className={styles.eyebrow}>{t("emblem.palette")}</span>
              <div className={styles.paletteList}>
                {brief.colors.map((color) => (
                  <article className={styles.paletteItem} key={color.hex}>
                    <span
                      className={styles.swatch}
                      style={{ background: color.hex }}
                    />
                    <div>
                      <strong>{color.name}</strong>
                      <p>{color.meaning}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {symbols.length ? (
            <section className={styles.section}>
              <span className={styles.eyebrow}>{t("emblem.symbols")}</span>
              <div className={styles.symbolGrid}>
                {symbols.map((symbol, index) => (
                  <div
                    className={styles.symbolCard}
                    key={`${symbol.name}-${index}`}
                  >
                    <strong>{symbol.name}</strong>
                    <p>{symbol.meaning}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <ShareActions
            emblemId={emblem.id}
            imageUrl={`/api/emblem/${emblem.id}`}
            surname={emblem.surname}
            url={shareUrl}
          />

          <div className={styles.createAction}>
            <Link className={styles.createLink} href={withLocale("/", locale)}>
              {t("emblem.create")}
            </Link>
          </div>

          {surnamePage?.research ? (
            <ResearchDetails
              contentLocale={contentLocale}
              locale={locale}
              research={surnamePage.research}
              slug={surnamePage.slug}
              t={t}
            />
          ) : null}

          <p className={styles.disclaimer}>
            {t("emblem.disclaimer", { surname: emblem.surname })}
          </p>
        </div>
        <SiteFooter
          builtBy={t("footer.builtBy")}
          collaboration={t("footer.collaboration")}
          locale={locale}
          privacy={t("footer.privacy")}
        />
      </div>
    </main>
  );
}
