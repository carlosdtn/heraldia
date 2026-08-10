"use client";

import { ChevronDown } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

import { ResultPanel } from "@/components/heraldia/result-panel";
import { useI18n } from "@/components/i18n/language-provider";
import { LanguageToggle } from "@/components/i18n/language-toggle";
import { SiteFooter } from "@/components/site-footer";
import { RateLimitModal } from "@/components/ui/rate-limit-modal";
import { ShareReadyModal } from "@/components/ui/share-ready-modal";
import {
  ApiRequestError,
  isRateLimitError,
  responseJson,
} from "@/lib/client/api-error";
import type { MessageKey } from "@/lib/i18n/messages";
import { withContentLocale, withLocale } from "@/lib/i18n/url";
import {
  type GeneratedEmblem,
  generatedEmblemSchema,
  publishEmblemResponseSchema,
  type ResearchItem,
  researchResponseSchema,
} from "@/lib/schemas/generation";
import {
  type HeraldiaInput,
  type HeraldiaStyle,
  heraldiaInputSchema,
  STYLE_VALUES,
  surnameSlug,
} from "@/lib/schemas/input";
import { emblemSharePath } from "@/lib/storage/emblem-url";
import {
  clearLocalDraft,
  loadLocalDraft,
  saveLocalDraft,
} from "@/lib/storage/local-draft";

import styles from "./heraldia.module.css";

function MapLoading() {
  const { t } = useI18n();
  return <div className={styles.mapLoading}>{t("loading.map")}</div>;
}

const SurnameOriginMap = dynamic(
  () =>
    import("@/components/heraldia/surname-origin-map").then(
      (module) => module.SurnameOriginMap,
    ),
  {
    ssr: false,
    loading: () => <MapLoading />,
  },
);

type EmblemState =
  | { status: "loading" }
  | { status: "ready"; emblem: GeneratedEmblem }
  | { status: "error"; message: string };

type FormState = {
  surname: string;
  countryOrRegion: string;
  provinceOrDepartment: string;
  locality: string;
  approximatePeriod: string;
  style: HeraldiaStyle;
};

const EMPTY_FORM: FormState = {
  surname: "",
  countryOrRegion: "",
  provinceOrDepartment: "",
  locality: "",
  approximatePeriod: "",
  style: "traditional-heraldic",
};

const EXAMPLE_SURNAMES = {
  en: ["Smith", "O'Connor", "Bennett", "Cooper", "Taylor"],
  es: ["Quispe", "Salazar", "Castañeda", "García", "Navarro"],
} as const;

function firstExampleSurname(locale: "en" | "es"): string {
  return EXAMPLE_SURNAMES[locale][0];
}

function randomExampleSurname(locale: "en" | "es"): string {
  const options = EXAMPLE_SURNAMES[locale];
  return options[Math.floor(Math.random() * options.length)];
}

const STYLE_MESSAGE_KEYS: Record<HeraldiaStyle, MessageKey> = {
  "traditional-heraldic": "style.traditional-heraldic",
  "iberian-medieval": "style.iberian-medieval",
  "contemporary-minimal": "style.contemporary-minimal",
  "epic-fantasy": "style.epic-fantasy",
};

const ERROR_MESSAGE_KEYS: Record<string, MessageKey> = {
  RESEARCH_FAILED: "error.RESEARCH_FAILED",
  RESEARCH_TIMEOUT: "error.RESEARCH_TIMEOUT",
  CONFIGURATION_ERROR: "error.CONFIGURATION_ERROR",
  IMAGE_GENERATION_FAILED: "error.IMAGE_GENERATION_FAILED",
  INVALID_REQUEST: "error.INVALID_REQUEST",
  PUBLISH_FAILED: "error.PUBLISH_FAILED",
};

type Props = {
  testerAccessActive?: boolean;
};

export function HeraldiaApp({ testerAccessActive = false }: Props) {
  const { locale, t } = useI18n();
  const loadingMessages = [
    t("loading.origin"),
    t("loading.sources"),
    t("loading.evidence"),
    t("loading.brief"),
  ];
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [exampleSurname, setExampleSurname] = useState(() =>
    firstExampleSurname(locale),
  );
  const [familyContextOpen, setFamilyContextOpen] = useState(false);
  const [results, setResults] = useState<ResearchItem[]>([]);
  const [emblems, setEmblems] = useState<Record<string, EmblemState>>({});
  const [phase, setPhase] = useState<
    "idle" | "researching" | "generating" | "done"
  >("idle");
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState("");
  const [storageWarning, setStorageWarning] = useState("");
  const [rateLimitError, setRateLimitError] = useState<ApiRequestError | null>(
    null,
  );
  const [sharePrompt, setSharePrompt] = useState<{
    emblem: GeneratedEmblem;
    style: HeraldiaStyle;
  } | null>(null);
  const rateLimitFocusRef = useRef<HTMLElement | null>(null);
  const progressRef = useRef<HTMLElement | null>(null);
  const shouldScrollToProgressRef = useRef(false);
  const closeSharePrompt = useCallback(() => setSharePrompt(null), []);

  useEffect(() => {
    setExampleSurname(randomExampleSurname(locale));
  }, [locale]);

  function rememberRequestFocus() {
    rateLimitFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }

  useEffect(() => {
    let cancelled = false;
    async function restoreDraft() {
      const draft = await loadLocalDraft();
      if (!draft || cancelled) return;
      const parsedInput = heraldiaInputSchema.safeParse(draft.input);
      if (parsedInput.success) {
        const input = parsedInput.data;
        setFamilyContextOpen(
          Boolean(
            input.familyContext.countryOrRegion ||
              input.familyContext.provinceOrDepartment ||
              input.familyContext.locality ||
              input.familyContext.approximatePeriod,
          ),
        );
        setForm({
          surname: input.surname,
          countryOrRegion: input.familyContext.countryOrRegion || "",
          provinceOrDepartment: input.familyContext.provinceOrDepartment || "",
          locality: input.familyContext.locality || "",
          approximatePeriod: input.familyContext.approximatePeriod || "",
          style: input.style,
        });
      }
      setResults(draft.results);
      setEmblems(
        Object.fromEntries(
          Object.entries(draft.emblems).map(([surname, emblem]) => [
            surname,
            { status: "ready", emblem },
          ]),
        ),
      );
      setPhase("done");
    }
    void restoreDraft();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (phase !== "researching") return;
    const timer = window.setInterval(
      () => setLoadingStep((current) => Math.min(current + 1, 3)),
      1800,
    );
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "researching" || !shouldScrollToProgressRef.current) return;
    const animationFrame = window.requestAnimationFrame(() => {
      progressRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
      shouldScrollToProgressRef.current = false;
    });
    return () => window.cancelAnimationFrame(animationFrame);
  }, [phase]);

  function buildInput(): HeraldiaInput {
    return heraldiaInputSchema.parse({
      surname: form.surname,
      familyContext: {
        countryOrRegion: form.countryOrRegion,
        provinceOrDepartment: form.provinceOrDepartment,
        locality: form.locality,
        approximatePeriod: form.approximatePeriod,
      },
      style: form.style,
      locale,
    });
  }

  function persist(
    input: HeraldiaInput,
    nextResults: ResearchItem[],
    nextEmblems: Record<string, EmblemState>,
  ) {
    const ready = Object.fromEntries(
      Object.entries(nextEmblems).flatMap(([surname, state]) =>
        state.status === "ready" ? [[surname, state.emblem]] : [],
      ),
    );
    void saveLocalDraft({
      createdAt: new Date().toISOString(),
      input,
      results: nextResults,
      emblems: ready,
    }).then((saved) => {
      setStorageWarning(saved ? "" : t("results.storageWarning"));
    });
  }

  async function generateOne(
    item: Extract<ResearchItem, { status: "fulfilled" }>,
    input: HeraldiaInput,
    currentResults: ResearchItem[],
    regenerate = false,
    previousEmblem?: GeneratedEmblem,
  ) {
    rememberRequestFocus();
    setEmblems((current) => ({
      ...current,
      [item.surname]: { status: "loading" },
    }));
    try {
      const response = await fetch("/api/generate-emblem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visualBrief: item.visualBrief,
          style: input.style,
          locale: item.locale,
          variationInstruction: null,
          regenerate,
        }),
      });
      const emblem = generatedEmblemSchema.parse(await responseJson(response));
      setEmblems((current) => {
        const next = {
          ...current,
          [item.surname]: { status: "ready" as const, emblem },
        };
        persist(input, currentResults, next);
        return next;
      });
      setSharePrompt({ emblem, style: input.style });
    } catch (reason) {
      if (isRateLimitError(reason)) setRateLimitError(reason);
      const key =
        reason instanceof ApiRequestError
          ? ERROR_MESSAGE_KEYS[reason.code]
          : undefined;
      const message = key ? t(key) : t("error.imageFailed");
      setEmblems((current) => ({
        ...current,
        [item.surname]: previousEmblem
          ? { status: "ready", emblem: previousEmblem }
          : { status: "error", message },
      }));
    }
  }

  async function submit() {
    rememberRequestFocus();
    setError("");
    setStorageWarning("");
    let input: HeraldiaInput;
    try {
      input = buildInput();
    } catch {
      setError(t("form.invalidSurname"));
      return;
    }

    shouldScrollToProgressRef.current = true;
    setPhase("researching");
    setLoadingStep(0);
    setResults([]);
    setEmblems({});
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = researchResponseSchema.parse(await responseJson(response));
      setResults(data.results);
      persist(input, data.results, {});
      setPhase("generating");
      const successful = data.results.filter(
        (item): item is Extract<ResearchItem, { status: "fulfilled" }> =>
          item.status === "fulfilled",
      );
      await Promise.allSettled(
        successful.map((item) => generateOne(item, input, data.results)),
      );
      setPhase("done");
    } catch (reason) {
      if (isRateLimitError(reason)) {
        setRateLimitError(reason);
        setError("");
      } else {
        const key =
          reason instanceof ApiRequestError
            ? ERROR_MESSAGE_KEYS[reason.code]
            : undefined;
        setError(key ? t(key) : t("error.researchFailed"));
      }
      setPhase("idle");
    }
  }

  async function shareEmblem(emblem: GeneratedEmblem, style: HeraldiaStyle) {
    rememberRequestFocus();
    let published: ReturnType<typeof publishEmblemResponseSchema.parse>;
    try {
      const response = await fetch("/api/publish-emblem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          surname: emblem.surname,
          locale: emblem.locale,
          imageBase64: emblem.imageBase64,
          mimeType: emblem.mimeType,
          model: emblem.model,
          visualBrief: emblem.visualBrief,
          style,
        }),
      });
      published = publishEmblemResponseSchema.parse(
        await responseJson(response),
      );
    } catch (error) {
      if (isRateLimitError(error)) {
        setRateLimitError(error);
        return null;
      }
      throw error;
    }
    setEmblems((current) => {
      const state = current[emblem.surname];
      if (state?.status !== "ready") return current;
      const next = {
        ...current,
        [emblem.surname]: {
          status: "ready" as const,
          emblem: { ...state.emblem, id: published.id },
        },
      };
      persist(buildInput(), results, next);
      return next;
    });
    return new URL(
      withContentLocale(
        withLocale(
          emblemSharePath(emblem.surname, published.id),
          emblem.locale,
        ),
        emblem.locale,
      ),
      window.location.origin,
    ).toString();
  }

  function download(emblem: GeneratedEmblem) {
    const bytes = Uint8Array.from(atob(emblem.imageBase64), (character) =>
      character.charCodeAt(0),
    );
    const url = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `heraldia-${surnameSlug(emblem.surname)}.png`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function clearDraft() {
    void clearLocalDraft();
    setForm(EMPTY_FORM);
    setFamilyContextOpen(false);
    setResults([]);
    setEmblems({});
    setSharePrompt(null);
    setPhase("idle");
    setStorageWarning("");
  }

  const fulfilled = results.filter(
    (item): item is Extract<ResearchItem, { status: "fulfilled" }> =>
      item.status === "fulfilled",
  );
  const isBusy = phase === "researching" || phase === "generating";

  return (
    <div className={styles.appShell}>
      <div className={styles.container}>
        <header className={styles.siteHeader}>
          <div className={styles.brand}>
            <Image
              className={styles.brandMark}
              src="/heraldia-logo.svg"
              alt=""
              width={28}
              height={32}
              priority
            />
            <span>Heraldia</span>
          </div>
          <div className={styles.headerMeta}>
            {testerAccessActive ? (
              <a
                className={styles.testerBadge}
                href={withLocale("/tester-access", locale)}
              >
                {t("header.testerMode")}
              </a>
            ) : null}
            <span className={styles.headerTagline}>{t("header.tagline")}</span>
            <LanguageToggle />
          </div>
        </header>

        <section className={styles.hero}>
          <span className={styles.heroEyebrow}>{t("hero.eyebrow")}</span>
          <h1>
            {t("hero.title")}
            <br />
            <em>{t("hero.emphasis")}</em>
          </h1>
          <p>{t("hero.description")}</p>
        </section>

        <section className={styles.formCard} aria-label={t("form.aria")}>
          <div className={`${styles.formGrid} ${styles.surnameGrid}`}>
            <label>
              <span>{t("form.surname")}</span>
              <input
                value={form.surname}
                onChange={(event) =>
                  setForm({ ...form, surname: event.target.value })
                }
                placeholder={exampleSurname}
                maxLength={60}
              />
            </label>
          </div>

          <div className={styles.contextDisclosure}>
            <button
              type="button"
              className={styles.contextToggle}
              aria-expanded={familyContextOpen}
              aria-controls="family-context-fields"
              onClick={() => setFamilyContextOpen((current) => !current)}
            >
              <span className={styles.contextToggleLabel}>
                {t("form.familyContextTitle")}
              </span>
              <small>{t("form.optional")}</small>
              <ChevronDown
                aria-hidden="true"
                size={18}
                className={familyContextOpen ? styles.contextChevronOpen : ""}
              />
            </button>
            {familyContextOpen ? (
              <div id="family-context-fields" className={styles.contextFields}>
                <p>{t("form.familyContextHint")}</p>
                <div className={styles.formGrid}>
                  <label>
                    <span>{t("form.country")}</span>
                    <input
                      value={form.countryOrRegion}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          countryOrRegion: event.target.value,
                        })
                      }
                      placeholder={t("form.countryPlaceholder")}
                      maxLength={80}
                    />
                  </label>
                  <label>
                    <span>{t("form.province")}</span>
                    <input
                      value={form.provinceOrDepartment}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          provinceOrDepartment: event.target.value,
                        })
                      }
                      placeholder={t("form.provincePlaceholder")}
                      maxLength={80}
                    />
                  </label>
                  <label>
                    <span>{t("form.locality")}</span>
                    <input
                      value={form.locality}
                      onChange={(event) =>
                        setForm({ ...form, locality: event.target.value })
                      }
                      placeholder={t("form.localityPlaceholder")}
                      maxLength={80}
                    />
                  </label>
                  <label>
                    <span>{t("form.period")}</span>
                    <input
                      value={form.approximatePeriod}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          approximatePeriod: event.target.value,
                        })
                      }
                      placeholder={t("form.periodPlaceholder")}
                      maxLength={40}
                    />
                  </label>
                </div>
              </div>
            ) : null}
          </div>

          <fieldset>
            <legend>{t("form.style")}</legend>
            <div className={styles.styleOptions}>
              {STYLE_VALUES.map((style) => (
                <button
                  key={style}
                  type="button"
                  aria-pressed={form.style === style}
                  className={form.style === style ? styles.styleActive : ""}
                  onClick={() => setForm({ ...form, style })}
                >
                  {t(STYLE_MESSAGE_KEYS[style])}
                </button>
              ))}
            </div>
          </fieldset>

          <div className={styles.formActions}>
            <button
              className={styles.submitButton}
              type="button"
              disabled={isBusy}
              onClick={submit}
            >
              {isBusy
                ? t("form.working")
                : results.length
                  ? t("form.researchAgain")
                  : t("form.discover")}
            </button>
            <button
              className={styles.exampleButton}
              type="button"
              onClick={() =>
                setForm({
                  ...EMPTY_FORM,
                  surname: exampleSurname,
                })
              }
            >
              {t("form.tryExample", { surname: exampleSurname })}
            </button>
            {error ? <span className={styles.formError}>{error}</span> : null}
          </div>
          <p className={styles.privacyLine}>{t("form.privacy")}</p>
        </section>

        {isBusy && results.length === 0 ? (
          <section
            className={styles.loading}
            aria-live="polite"
            ref={progressRef}
          >
            <div className={styles.loadingEmblem}>
              <div />
              <div />
              <div />
              <div />
            </div>
            <p>{loadingMessages[loadingStep]}</p>
            <div className={styles.loadingDots}>
              {loadingMessages.map((message, index) => (
                <span
                  className={`${styles.loadingDot} ${index <= loadingStep ? styles.dotActive : ""}`}
                  key={message}
                />
              ))}
            </div>
          </section>
        ) : null}

        {results.length ? (
          <section className={styles.results} ref={progressRef}>
            <div className={styles.resultsTitle}>
              <h2>{results.map((item) => item.surname).join(" · ")}</h2>
              <span className={styles.resultsTitleMeta}>
                {t(STYLE_MESSAGE_KEYS[form.style])}
              </span>
            </div>
            <SurnameOriginMap items={fulfilled} />
            <div className={styles.resultsGrid}>
              {fulfilled.map((item, index) => (
                <ResultPanel
                  key={item.surname}
                  item={item}
                  index={index}
                  emblem={emblems[item.surname]}
                  onDownload={download}
                  onShare={(emblem) => shareEmblem(emblem, form.style)}
                  onRegenerate={() => {
                    const previous = emblems[item.surname];
                    return generateOne(
                      item,
                      buildInput(),
                      results,
                      true,
                      previous?.status === "ready"
                        ? previous.emblem
                        : undefined,
                    );
                  }}
                />
              ))}
              {results
                .filter((item) => item.status === "rejected")
                .map((item) => (
                  <article className={styles.failedPanel} key={item.surname}>
                    <h3>{item.surname}</h3>
                    <p>
                      {ERROR_MESSAGE_KEYS[item.error.code]
                        ? t(ERROR_MESSAGE_KEYS[item.error.code])
                        : item.error.message}
                    </p>
                  </article>
                ))}
            </div>
            <p className={styles.disclaimer}>{t("results.disclaimer")}</p>
            {storageWarning ? (
              <p className={styles.storageWarning}>{storageWarning}</p>
            ) : null}
            <button
              className={styles.clearButton}
              type="button"
              onClick={clearDraft}
            >
              {t("results.clear")}
            </button>
          </section>
        ) : null}

        <SiteFooter
          builtBy={t("footer.builtBy")}
          collaboration={t("footer.collaboration")}
          locale={locale}
          privacy={t("footer.privacy")}
        />
        <RateLimitModal
          error={rateLimitError}
          returnFocus={rateLimitFocusRef.current}
          onClose={() => setRateLimitError(null)}
        />
        {sharePrompt ? (
          <ShareReadyModal
            emblem={sharePrompt.emblem}
            onClose={closeSharePrompt}
            onCreateLink={(emblem) => shareEmblem(emblem, sharePrompt.style)}
          />
        ) : null}
      </div>
    </div>
  );
}
