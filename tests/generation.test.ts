import { describe, expect, test } from "bun:test";

import {
  generatedEmblemSchema,
  localDraftEmblemSchema,
} from "@/lib/schemas/generation";
import { testPng, testVisualBrief } from "@/tests/helpers/visual-brief";

describe("generated emblem persistence", () => {
  test("accepts the network-free PNG fixture", () => {
    const generated = generatedEmblemSchema.parse({
      surname: "Castañeda",
      locale: "es",
      imageBase64: testPng,
      mimeType: "image/png",
      model: "fixture",
      visualBrief: testVisualBrief,
      id: null,
    });
    expect(generated.locale).toBe("es");
  });

  test("strips image base64 from local draft metadata", () => {
    const stored = localDraftEmblemSchema.parse({
      surname: "Castañeda",
      imageBase64: testPng,
      mimeType: "image/png",
      model: "fixture",
      visualBrief: testVisualBrief,
      id: null,
      imageKey: "draft:castaneda",
    });

    expect(stored).not.toHaveProperty("imageBase64");
    expect(JSON.stringify(stored)).not.toContain(testPng);
  });
});
