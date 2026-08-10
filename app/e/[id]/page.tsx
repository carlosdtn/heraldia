import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { STYLE_LABELS } from "@/lib/schemas/input";
import { getEmblem } from "@/lib/storage/emblem-store";

import { CopyLinkButton } from "./copy-link-button";
import styles from "./emblem-page.module.css";
import { OriginMap } from "./origin-map";

type Props = { params: Promise<{ id: string }> };

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://heraldia.carlostarmeno.com";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const emblem = await getEmblem(id);
  if (!emblem) return { title: "Emblem not found — Heraldia" };

  const title = `${emblem.surname} — an original emblem by Heraldia`;
  const description = `${STYLE_LABELS[emblem.style as keyof typeof STYLE_LABELS] ?? emblem.style} emblem inspired by the probable history of the surname ${emblem.surname}.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${siteUrl}/e/${id}`,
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

export default async function EmblemPage({ params }: Props) {
  const { id } = await params;
  const emblem = await getEmblem(id);
  if (!emblem) notFound();

  const { visual_brief: brief } = emblem;
  const symbols = [...brief.primarySymbols, ...brief.secondarySymbols];
  const shareUrl = `${siteUrl}/e/${id}`;

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Link className={styles.brand} href="/">
          Heraldia
        </Link>

        <div className={styles.card}>
          <figure className={styles.figure}>
            {/* biome-ignore lint/performance/noImgElement: fixed-size server-rendered PNG, no responsive variants needed */}
            <img
              className={styles.emblemImage}
              src={`/api/emblem/${id}`}
              alt={`Original artistic emblem for ${emblem.surname}`}
              width={1024}
              height={1024}
            />
            <figcaption className={styles.caption}>
              original emblem · {brief.emblemType.replaceAll("-", " ")}
            </figcaption>
          </figure>

          <span className={styles.styleLabel}>
            {STYLE_LABELS[emblem.style as keyof typeof STYLE_LABELS] ??
              emblem.style}
          </span>
          <h1 className={styles.title}>{emblem.surname}</h1>

          <blockquote className={styles.rationale}>
            “{brief.rationale}”
          </blockquote>

          {brief.region ? (
            <section className={styles.section}>
              <span className={styles.eyebrow}>Probable origin</span>
              <OriginMap region={brief.region} />
            </section>
          ) : null}

          {brief.colors.length ? (
            <section className={styles.section}>
              <span className={styles.eyebrow}>Palette</span>
              <div className={styles.paletteList}>
                {brief.colors.map((color) => (
                  <span className={styles.paletteItem} key={color.hex}>
                    <span
                      className={styles.swatch}
                      style={{ background: color.hex }}
                    />
                    {color.name}
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          {symbols.length ? (
            <section className={styles.section}>
              <span className={styles.eyebrow}>Symbols</span>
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

          <div className={styles.actions}>
            <Link className={styles.primaryButton} href="/">
              Create your own emblem
            </Link>
            <CopyLinkButton url={shareUrl} />
          </div>

          <p className={styles.disclaimer}>
            This emblem is an original artistic interpretation inspired by the
            probable historical and cultural context of the surname{" "}
            {emblem.surname}. Sharing a surname does not establish descent from
            a lineage or rights to a historical coat of arms.
          </p>
        </div>
      </div>
    </main>
  );
}
