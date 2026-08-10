import { generateText, Output } from "ai";
import { z } from "zod";

import { researchModel } from "@/lib/ai/research-provider";
import { getEnv } from "@/lib/config/env";
import type { Locale } from "@/lib/i18n/messages";
import { collectVerifiedSources } from "@/lib/research/normalize-evidence";
import {
  readCachedVisualBrief,
  writeCachedVisualBrief,
} from "@/lib/research/research-cache";
import { canonicalSourceUrl } from "@/lib/research/source-policy";
import type { HeraldiaStyle } from "@/lib/schemas/input";
import type { EvidenceSource, SurnameResearch } from "@/lib/schemas/research";
import {
  type VisualBrief,
  visualBriefOutputSchema,
  visualSymbolSchema,
} from "@/lib/schemas/visual-brief";
import { buildImagePrompt } from "@/lib/visual/build-image-prompt";
import { enforceVisualPolicy } from "@/lib/visual/visual-policy";

const briefDraftSchema = visualBriefOutputSchema.omit({ imagePrompt: true });

// The wire schema for the model call below. Asking the model to reproduce a
// full evidenceSourceSchema object per citation (exact title, publisher,
// sourceType, an RFC3339 retrievedAt) turned out to be unreliable in practice
// -- it would fabricate a placeholder source with an empty/invalid url rather
// than skip a citation, which fails structured-output validation and takes
// the whole request down with it. Asking for a bare URL string it copies from
// the supplied research is a much smaller ask, and citedSourceUrls is
// resolved against collectVerifiedSources() after generation: anything that
// doesn't match a real, already-verified source is dropped rather than
// trusted, mirroring how normalizeEvidence() treats the research object
// itself.
const symbolDraftSchema = visualSymbolSchema
  .omit({ basedOnSources: true })
  .extend({ citedSourceUrls: z.array(z.string().max(2048)).max(8) });

const modelOutputSchema = briefDraftSchema
  .omit({ primarySymbols: true, secondarySymbols: true })
  .extend({
    primarySymbols: z.array(symbolDraftSchema).min(1).max(4),
    secondarySymbols: z.array(symbolDraftSchema).max(4),
  });

function resolveCitations(
  symbols: z.infer<typeof symbolDraftSchema>[],
  verified: Map<string, EvidenceSource>,
) {
  return symbols.map(({ citedSourceUrls, ...symbol }) => ({
    ...symbol,
    basedOnSources: citedSourceUrls.flatMap((url) => {
      try {
        const source = verified.get(canonicalSourceUrl(url));
        return source ? [source] : [];
      } catch {
        return [];
      }
    }),
  }));
}

function fixtureBrief(
  research: SurnameResearch,
  style: HeraldiaStyle,
  locale: Locale,
): VisualBrief {
  const es = locale === "es";
  const source = research.culturalContext.sources[0];
  const draft = {
    surname: research.surname,
    emblemType: "seal" as const,
    culturalReference:
      research.culturalContext.value?.join(", ") ||
      (es ? "Artesanía geométrica sobria" : "Restrained geometric craft"),
    historicalPeriod: research.earliestReference.value?.period ?? null,
    region: research.probableOrigin.value,
    primarySymbols: [
      {
        name: es ? "Piedra arraigada" : "Rooted stone",
        visualDescription: es
          ? "Una forma geométrica de piedra con base arraigada"
          : "A single geometric stone form with a rooted base",
        meaning: es ? "Continuidad y lugar" : "Continuity and place",
        reasonForSelection: es
          ? "Derivada del contexto cultural sintético"
          : "Derived from the synthetic cultural fixture",
        confidence: "medium" as const,
        context: "cultural-interpretation" as const,
        basedOnSources: source ? [source] : [],
      },
    ],
    secondarySymbols: [],
    colors: [
      {
        name: es ? "Bosque" : "Forest",
        hex: "#2E4636",
        meaning: es ? "Continuidad" : "Continuity",
        reasonForSelection: es ? "Paleta de Heraldia" : "Heraldia palette",
      },
      {
        name: es ? "Oro antiguo" : "Old gold",
        hex: "#A98C4B",
        meaning: es ? "Memoria" : "Memory",
        reasonForSelection: es ? "Paleta de Heraldia" : "Heraldia palette",
      },
    ],
    materials: [es ? "tinta de archivo" : "archival ink"],
    patterns: [es ? "geometría sobria" : "restrained geometry"],
    composition: es
      ? "Sello centrado y equilibrado con amplio espacio negativo."
      : "Centered, balanced seal with generous negative space.",
    avoid: [],
    rationale: es
      ? "Un sello original basado en un contexto sintético de prueba."
      : "An original seal based on synthetic fixture context.",
  };
  const imagePrompt = buildImagePrompt(draft, style);
  return enforceVisualPolicy({ ...draft, imagePrompt }, research);
}

export async function buildVisualBrief(
  research: SurnameResearch,
  style: HeraldiaStyle,
  locale: Locale,
) {
  const env = getEnv();
  if (env.HERALDIA_USE_FIXTURES === "true")
    return fixtureBrief(research, style, locale);

  const cached = await readCachedVisualBrief(
    research.normalizedSurname,
    style,
    locale,
  );
  // The stored brief holds the normalized surname, so the caller's original
  // casing is restored the same way the research cache does it.
  if (cached) return { ...cached, surname: research.surname };

  const result = await generateText({
    model: researchModel(),
    output: Output.object({ schema: modelOutputSchema }),
    // A visual brief is a bounded transformation of already-validated
    // research, not a second research task. Low reasoning keeps it inside the
    // route budget. If it copies a URL inaccurately, resolveCitations drops it
    // instead of trusting it, so latency does not weaken the evidence policy.
    reasoning: "low",
    maxOutputTokens: 5_000,
    providerOptions: { openai: { textVerbosity: "low" } },
    abortSignal: AbortSignal.timeout(45_000),
    maxRetries: 1,
    system: `You create culturally appropriate visual briefs from validated surname research. Write every generated name, description, meaning, rationale, and explanation in ${locale === "es" ? "Spanish" : "English"}. Use only supplied evidence. Keep surname origin, current distribution, user-declared family branch, lineage-specific heraldry, and the new artistic emblem separate. Do not imply genealogy, nobility, or heraldic rights. Never default to a European shield; prefer a seal, medallion, geometric, textile, or modern emblem unless the evidence supports a heraldic visual tradition. For each symbol, citedSourceUrls must be exact URL strings copied verbatim from a source already present in the research -- reuse the url field exactly, character for character. If no supplied source supports a symbol, leave citedSourceUrls empty; never invent, paraphrase, or leave a placeholder URL.`,
    // familyBranch is withheld deliberately. It is user-declared, it is not
    // evidence, and the project's core rule is that it never alters the
    // surname's origin — yet handing it to the model let it bleed into the
    // symbolism of an emblem the disclaimers say it does not touch. Removing
    // it also makes the brief a pure function of (surname, style), which is
    // what allows it to be cached in the shared tier.
    prompt: `Create a concise visual brief for style ${style}. Validated research:\n${JSON.stringify({ ...research, familyBranch: null })}`,
  });
  const verifiedSources = collectVerifiedSources(research);
  const draft = briefDraftSchema.parse({
    ...result.output,
    primarySymbols: resolveCitations(
      result.output.primarySymbols,
      verifiedSources,
    ),
    secondarySymbols: resolveCitations(
      result.output.secondarySymbols,
      verifiedSources,
    ),
  });
  const imagePrompt = buildImagePrompt(draft, style);
  const brief = enforceVisualPolicy({ ...draft, imagePrompt }, research);
  await writeCachedVisualBrief(research.normalizedSurname, style, locale, {
    ...brief,
    surname: research.normalizedSurname,
  });
  return brief;
}
