import { describe, expect, test } from "bun:test";

import {
  generatedEmblemSchema,
  localDraftEmblemSchema,
} from "@/lib/schemas/generation";

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

const visualBrief = {
  surname: "Castañeda",
  emblemType: "seal" as const,
  culturalReference: "Synthetic test context",
  historicalPeriod: null,
  region: null,
  primarySymbols: [
    {
      name: "Stone",
      visualDescription: "A geometric stone",
      meaning: "Continuity",
      reasonForSelection: "Fixture evidence",
      confidence: "medium" as const,
      context: "cultural-interpretation" as const,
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

describe("generated emblem persistence", () => {
  test("accepts the network-free PNG fixture", () => {
    expect(
      generatedEmblemSchema.safeParse({
        surname: "Castañeda",
        imageBase64: PNG,
        mimeType: "image/png",
        model: "fixture",
        visualBrief,
        id: null,
      }).success,
    ).toBe(true);
  });

  test("strips image base64 from local draft metadata", () => {
    const stored = localDraftEmblemSchema.parse({
      surname: "Castañeda",
      imageBase64: PNG,
      mimeType: "image/png",
      model: "fixture",
      visualBrief,
      id: null,
      imageKey: "draft:castaneda",
    });

    expect(stored).not.toHaveProperty("imageBase64");
    expect(JSON.stringify(stored)).not.toContain(PNG);
  });
});
