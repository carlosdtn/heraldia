import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output } from "ai";

import { getEnv, getResearchKey } from "@/lib/config/env";
import type { HeraldiaStyle } from "@/lib/schemas/input";
import type { SurnameResearch } from "@/lib/schemas/research";
import {
  type VisualBrief,
  visualBriefSchema,
} from "@/lib/schemas/visual-brief";
import { buildImagePrompt } from "@/lib/visual/build-image-prompt";
import { enforceVisualPolicy } from "@/lib/visual/visual-policy";

const briefDraftSchema = visualBriefSchema.omit({ imagePrompt: true });

function fixtureBrief(
  research: SurnameResearch,
  style: HeraldiaStyle,
): VisualBrief {
  const source = research.culturalContext.sources[0];
  const draft = {
    surname: research.surname,
    emblemType: "seal" as const,
    culturalReference:
      research.culturalContext.value?.join(", ") ||
      "Restrained geometric craft",
    historicalPeriod: research.earliestReference.value?.period ?? null,
    region: research.probableOrigin.value,
    primarySymbols: [
      {
        name: "Rooted stone",
        visualDescription: "A single geometric stone form with a rooted base",
        meaning: "Continuity and place",
        reasonForSelection: "Derived from the synthetic cultural fixture",
        confidence: "medium" as const,
        context: "cultural-interpretation" as const,
        basedOnSources: source ? [source] : [],
      },
    ],
    secondarySymbols: [],
    colors: [
      {
        name: "Forest",
        hex: "#2E4636",
        meaning: "Continuity",
        reasonForSelection: "Heraldia palette",
      },
      {
        name: "Old gold",
        hex: "#A98C4B",
        meaning: "Memory",
        reasonForSelection: "Heraldia palette",
      },
    ],
    materials: ["archival ink"],
    patterns: ["restrained geometry"],
    composition: "Centered, balanced seal with generous negative space.",
    avoid: [],
    rationale: "An original seal based on synthetic fixture context.",
  };
  const imagePrompt = buildImagePrompt(draft, style);
  return enforceVisualPolicy({ ...draft, imagePrompt }, research);
}

export async function buildVisualBrief(
  research: SurnameResearch,
  style: HeraldiaStyle,
) {
  const env = getEnv();
  if (env.HERALDIA_USE_FIXTURES === "true")
    return fixtureBrief(research, style);

  const provider = createOpenAI({ apiKey: getResearchKey() });
  const result = await generateText({
    model: provider.responses(env.RESEARCH_MODEL),
    output: Output.object({ schema: briefDraftSchema }),
    abortSignal: AbortSignal.timeout(45_000),
    maxRetries: 1,
    system:
      "You create culturally appropriate visual briefs from validated surname research. Use only supplied evidence. Keep surname origin, current distribution, user-declared family branch, lineage-specific heraldry, and the new artistic emblem separate. Do not imply genealogy, nobility, or heraldic rights. Never default to a European shield; prefer a seal, medallion, geometric, textile, or modern emblem unless the evidence supports a heraldic visual tradition. Each symbol must cite only sources already present in the research.",
    prompt: `Create a concise visual brief for style ${style}. Validated research:\n${JSON.stringify(research)}`,
  });
  const draft = briefDraftSchema.parse(result.output);
  const imagePrompt = buildImagePrompt(draft, style);
  return enforceVisualPolicy({ ...draft, imagePrompt }, research);
}
