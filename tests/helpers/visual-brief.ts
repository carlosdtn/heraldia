import type { VisualBrief } from "@/lib/schemas/visual-brief";

export const testVisualBrief: VisualBrief = {
  surname: "Castañeda",
  emblemType: "seal",
  culturalReference: "Synthetic test context",
  historicalPeriod: null,
  region: null,
  primarySymbols: [
    {
      name: "Stone",
      visualDescription: "A geometric stone",
      meaning: "Continuity",
      reasonForSelection: "Fixture evidence",
      confidence: "medium",
      context: "cultural-interpretation",
      basedOnSources: [],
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
      name: "Gold",
      hex: "#A98C4B",
      meaning: "Memory",
      reasonForSelection: "Heraldia palette",
    },
  ],
  materials: [],
  patterns: [],
  composition: "Centered seal",
  avoid: [],
  rationale: "Synthetic fixture rationale",
  imagePrompt: "Generate a synthetic seal fixture.",
};

export const testPng =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
