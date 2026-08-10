"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useState } from "react";

import { ResultPanel } from "@/components/heraldia/result-panel";
import {
  type GeneratedEmblem,
  generatedEmblemSchema,
  type ResearchItem,
  researchResponseSchema,
} from "@/lib/schemas/generation";
import {
  type HeraldiaInput,
  type HeraldiaStyle,
  heraldiaInputSchema,
  STYLE_LABELS,
  STYLE_VALUES,
} from "@/lib/schemas/input";
import {
  clearLocalDraft,
  loadLocalDraft,
  saveLocalDraft,
} from "@/lib/storage/local-draft";

import styles from "./heraldia.module.css";

const SurnameOriginMap = dynamic(
  () =>
    import("@/components/heraldia/surname-origin-map").then(
      (module) => module.SurnameOriginMap,
    ),
  {
    ssr: false,
    loading: () => <div className={styles.mapLoading}>Preparing the map…</div>,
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

const LOADING_MESSAGES = [
  "Searching for the probable origin…",
  "Comparing independent sources…",
  "Separating evidence from inference…",
  "Building the visual brief…",
];

async function responseJson(response: Response) {
  const body = (await response.json()) as { message?: string };
  if (!response.ok)
    throw new Error(body.message || "The request could not be completed.");
  return body;
}

export function HeraldiaApp() {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [results, setResults] = useState<ResearchItem[]>([]);
  const [emblems, setEmblems] = useState<Record<string, EmblemState>>({});
  const [phase, setPhase] = useState<
    "idle" | "researching" | "generating" | "done"
  >("idle");
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState("");
  const [storageWarning, setStorageWarning] = useState("");

  useEffect(() => {
    const draft = loadLocalDraft();
    if (!draft) return;
    const parsedInput = heraldiaInputSchema.safeParse(draft.input);
    if (parsedInput.success) {
      const input = parsedInput.data;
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
  }, []);

  useEffect(() => {
    if (phase !== "researching") return;
    const timer = window.setInterval(
      () =>
        setLoadingStep((current) =>
          Math.min(current + 1, LOADING_MESSAGES.length - 1),
        ),
      1800,
    );
    return () => window.clearInterval(timer);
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
    const saved = saveLocalDraft({
      version: 2,
      createdAt: new Date().toISOString(),
      input,
      results: nextResults,
      emblems: ready,
    });
    setStorageWarning(
      saved
        ? ""
        : "The browser could not save every result. Download images before leaving.",
    );
  }

  async function generateOne(
    item: Extract<ResearchItem, { status: "fulfilled" }>,
    input: HeraldiaInput,
    currentResults: ResearchItem[],
    regenerate = false,
  ) {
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
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : "Image generation failed.";
      setEmblems((current) => ({
        ...current,
        [item.surname]: { status: "error", message },
      }));
    }
  }

  async function submit() {
    setError("");
    setStorageWarning("");
    let input: HeraldiaInput;
    try {
      input = buildInput();
    } catch {
      setError(
        "Enter a valid surname using letters, spaces, hyphens, or apostrophes.",
      );
      return;
    }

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
      setError(reason instanceof Error ? reason.message : "Research failed.");
      setPhase("idle");
    }
  }

  function download(emblem: GeneratedEmblem) {
    const bytes = Uint8Array.from(atob(emblem.imageBase64), (character) =>
      character.charCodeAt(0),
    );
    const url = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `heraldia-${emblem.surname.toLocaleLowerCase("en")}.png`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function clearDraft() {
    clearLocalDraft();
    setForm(EMPTY_FORM);
    setResults([]);
    setEmblems({});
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
          <span className={styles.headerTagline}>
            Contemporary heraldic archive
          </span>
        </header>

        <section className={styles.hero}>
          <span className={styles.heroEyebrow}>Original emblems</span>
          <h1>
            One surname.
            <br />
            <em>A visual history.</em>
          </h1>
          <p>
            Explore the probable context of your surname and create an original
            emblem inspired by its history.
          </p>
        </section>

        <section className={styles.formCard} aria-label="Surname research form">
          <div className={styles.formGrid}>
            <label>
              <span>Surname</span>
              <input
                value={form.surname}
                onChange={(event) =>
                  setForm({ ...form, surname: event.target.value })
                }
                placeholder="Noriega"
                maxLength={60}
              />
            </label>
            <label>
              <span>Family country or region · optional</span>
              <input
                value={form.countryOrRegion}
                onChange={(event) =>
                  setForm({ ...form, countryOrRegion: event.target.value })
                }
                placeholder="Peru"
                maxLength={80}
              />
            </label>
            <label>
              <span>Province or department · optional</span>
              <input
                value={form.provinceOrDepartment}
                onChange={(event) =>
                  setForm({ ...form, provinceOrDepartment: event.target.value })
                }
                placeholder="Cajamarca"
                maxLength={80}
              />
            </label>
            <label>
              <span>Locality · optional</span>
              <input
                value={form.locality}
                onChange={(event) =>
                  setForm({ ...form, locality: event.target.value })
                }
                placeholder="Family locality"
                maxLength={80}
              />
            </label>
            <label>
              <span>Approximate year or century · optional</span>
              <input
                value={form.approximatePeriod}
                onChange={(event) =>
                  setForm({ ...form, approximatePeriod: event.target.value })
                }
                placeholder="Around 1880"
                maxLength={40}
              />
            </label>
          </div>

          <fieldset>
            <legend>Visual style</legend>
            <div className={styles.styleOptions}>
              {STYLE_VALUES.map((style) => (
                <button
                  key={style}
                  type="button"
                  aria-pressed={form.style === style}
                  className={form.style === style ? styles.styleActive : ""}
                  onClick={() => setForm({ ...form, style })}
                >
                  {STYLE_LABELS[style]}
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
                ? "Working…"
                : results.length
                  ? "Research again"
                  : "Discover my surname"}
            </button>
            <button
              className={styles.exampleButton}
              type="button"
              onClick={() =>
                setForm({
                  ...EMPTY_FORM,
                  surname: "Noriega",
                  countryOrRegion: "Peru",
                })
              }
            >
              Try Noriega
            </button>
            {error ? <span className={styles.formError}>{error}</span> : null}
          </div>
          <p className={styles.privacyLine}>
            Your surname and family context are sent to the research provider.
            Visual briefs are sent to OpenAI. Each generated emblem is saved so
            it can be shared via a public link — your family context is never
            included.
          </p>
        </section>

        {isBusy && results.length === 0 ? (
          <section className={styles.loading} aria-live="polite">
            <div className={styles.loadingEmblem}>
              <div />
              <div />
              <div />
              <div />
            </div>
            <p>{LOADING_MESSAGES[loadingStep]}</p>
            <div className={styles.loadingDots}>
              {LOADING_MESSAGES.map((message, index) => (
                <span
                  className={`${styles.loadingDot} ${index <= loadingStep ? styles.dotActive : ""}`}
                  key={message}
                />
              ))}
            </div>
          </section>
        ) : null}

        {results.length ? (
          <section className={styles.results}>
            <div className={styles.resultsTitle}>
              <h2>{results.map((item) => item.surname).join(" · ")}</h2>
              <span className={styles.resultsTitleMeta}>
                {STYLE_LABELS[form.style]}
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
                  onRegenerate={() =>
                    generateOne(item, buildInput(), results, true)
                  }
                />
              ))}
              {results
                .filter((item) => item.status === "rejected")
                .map((item) => (
                  <article className={styles.failedPanel} key={item.surname}>
                    <h3>{item.surname}</h3>
                    <p>{item.error.message}</p>
                  </article>
                ))}
            </div>
            <p className={styles.disclaimer}>
              These emblems are original artistic interpretations inspired by
              probable historical and cultural context. Sharing a surname does
              not establish descent from a lineage or rights to a historical
              coat of arms.
            </p>
            {storageWarning ? (
              <p className={styles.storageWarning}>{storageWarning}</p>
            ) : null}
            <button
              className={styles.clearButton}
              type="button"
              onClick={clearDraft}
            >
              Clear local draft
            </button>
          </section>
        ) : null}
      </div>
    </div>
  );
}
