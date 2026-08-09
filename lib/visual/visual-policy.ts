import type { SurnameResearch } from "@/lib/schemas/research";
import {
  type VisualBrief,
  visualBriefSchema,
} from "@/lib/schemas/visual-brief";

const REQUIRED_AVOID = [
  "existing coats of arms",
  "claims of nobility or lineage",
  "surname or motto text",
  "letters and typography",
  "flags",
  "people and hands",
  "watermarks",
  "modern logos",
];

export function enforceVisualPolicy(
  brief: VisualBrief,
  research: SurnameResearch,
): VisualBrief {
  const emblemType =
    brief.emblemType === "heraldic-shield" &&
    research.heraldicReferences.length === 0
      ? "seal"
      : brief.emblemType;
  return visualBriefSchema.parse({
    ...brief,
    emblemType,
    avoid: [...new Set([...brief.avoid, ...REQUIRED_AVOID])],
    primarySymbols: brief.primarySymbols.filter(
      (symbol) => symbol.confidence !== "unknown",
    ),
  });
}
