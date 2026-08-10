import { describe, expect, test } from "bun:test";

import { sampleResearch } from "@/lib/fixtures/sample-research";
import type { VisualBrief } from "@/lib/schemas/visual-brief";
import { buildImagePrompt } from "@/lib/visual/build-image-prompt";
import { enforceVisualPolicy } from "@/lib/visual/visual-policy";

function brief(): VisualBrief {
  return {
    surname: "Example",
    emblemType: "heraldic-shield",
    culturalReference: "Synthetic geometric carving",
    historicalPeriod: "1720",
    region: {
      country: "Exampleland",
      countryCode: null,
      region: null,
      provinceOrDepartment: null,
      locality: null,
      coordinates: null,
    },
    primarySymbols: [
      {
        name: "Stone",
        visualDescription: "A geometric stone",
        meaning: "Continuity",
        reasonForSelection: "Synthetic fixture",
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
        reasonForSelection: "Fixture",
      },
      {
        name: "Gold",
        hex: "#A98C4B",
        meaning: "Memory",
        reasonForSelection: "Fixture",
      },
    ],
    materials: ["ink"],
    patterns: ["geometry"],
    composition: "Centered and balanced",
    avoid: [],
    rationale: "Synthetic rationale",
    imagePrompt: "placeholder",
  };
}

describe("visual policy", () => {
  test("does not default to a shield without heraldic evidence", () => {
    expect(
      enforceVisualPolicy(brief(), sampleResearch("Example")).emblemType,
    ).toBe("seal");
  });

  test("builds a server-owned prompt with mandatory restrictions", () => {
    const prompt = buildImagePrompt(
      brief(),
      "traditional-heraldic",
      "Use fewer ornaments",
    );
    expect(prompt).toContain("original artistic interpretation");
    expect(prompt).toContain("clean outer silhouette");
    expect(prompt).toContain("Do not add a square card");
    expect(prompt).toContain("No surname, no motto, no letters");
    expect(prompt).toContain("subordinate to every restriction");
    expect(prompt).not.toContain(
      "legal heraldic rights.\n\nNo surname, no motto, no letters, no typography, no watermark, no people, no hands, no flags, no modern logos, no interface elements, and no photorealistic mockup.\nUse fewer ornaments",
    );
  });
});
