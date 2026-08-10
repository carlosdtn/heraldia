import { type HeraldiaStyle, STYLE_LABELS } from "@/lib/schemas/input";
import type { VisualBrief } from "@/lib/schemas/visual-brief";
import { periodStyleRule, STYLE_RULES } from "@/lib/visual/style-rules";

function placeText(brief: Pick<VisualBrief, "region">) {
  const place = brief.region;
  return (
    [
      place?.country,
      place?.region,
      place?.provinceOrDepartment,
      place?.locality,
    ]
      .filter(Boolean)
      .join(", ") || "Not established with sufficient confidence"
  );
}

export function buildImagePrompt(
  brief: Omit<VisualBrief, "imagePrompt"> | VisualBrief,
  style: HeraldiaStyle,
  variationInstruction?: string | null,
) {
  const primary = brief.primarySymbols
    .map(
      (symbol) =>
        `${symbol.name}: ${symbol.visualDescription}. Meaning: ${symbol.meaning}.`,
    )
    .join("\n");
  const secondary = brief.secondarySymbols
    .map((symbol) => `${symbol.name}: ${symbol.visualDescription}.`)
    .join("\n");
  const colors = brief.colors
    .map((color) => `${color.name} (${color.hex}): ${color.meaning}.`)
    .join("\n");
  const variation = variationInstruction
    ? `Optional variation preference, subordinate to every restriction below: ${variationInstruction}`
    : "";

  return `Create an original cultural family emblem inspired by the documented or probable context of the surname ${brief.surname}. The surname is internal context only and must not be written in the image.

Probable geographic context:
${placeText(brief)}.

Historical period:
${brief.historicalPeriod || "Not established; avoid invented period-specific claims"}.

Cultural and artistic references:
${brief.culturalReference}
${periodStyleRule(brief.historicalPeriod)}

Selected style: ${STYLE_LABELS[style]}.
${STYLE_RULES[style]}

Emblem format:
${brief.emblemType}.

Primary symbols:
${primary}

Secondary symbols:
${secondary || "None"}

Color palette:
${colors}

Composition:
${brief.composition}

Materials and patterns:
${[...brief.materials, ...brief.patterns].join(", ") || "Restrained flat materials"}.

${variation}

Create a centered, balanced, clearly readable emblem. Use clean shapes, controlled ornamentation, and culturally appropriate visual references. Isolate the complete emblem with a clean outer silhouette. Use a transparent background when supported; otherwise use one plain, uniform background color that is clearly separated from the emblem. Do not add a square card, frame, scene, pedestal, or decorative backdrop.

The result must be an original artistic interpretation. It must not reproduce an existing coat of arms or imply ownership, nobility, genealogy, or legal heraldic rights.

No surname, no motto, no letters, no typography, no watermark, no people, no hands, no flags, no modern logos, no interface elements, and no photorealistic mockup.`;
}
