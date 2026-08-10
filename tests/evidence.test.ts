import { describe, expect, test } from "bun:test";
import { sampleResearch } from "@/lib/fixtures/sample-research";
import { scoreConfidence } from "@/lib/research/confidence";
import { normalizeEvidence } from "@/lib/research/normalize-evidence";
import type { EvidenceSource } from "@/lib/schemas/research";

const source = (
  url: string,
  sourceType: EvidenceSource["sourceType"] = "secondary",
): EvidenceSource => ({
  title: "Source",
  url,
  publisher: null,
  sourceType,
  retrievedAt: "2026-01-01T00:00:00.000Z",
});

describe("evidence policy", () => {
  test("scores direct or independent evidence", () => {
    expect(
      scoreConfidence("value", [
        source("https://archive.example/a", "archive"),
      ]),
    ).toBe("high");
    expect(
      scoreConfidence("value", [
        source("https://one.example/a"),
        source("https://two.example/b"),
      ]),
    ).toBe("high");
    expect(scoreConfidence("value", [source("https://one.example/a")])).toBe(
      "medium",
    );
    expect(scoreConfidence(undefined, [])).toBe("unknown");
  });

  test("removes unverified URLs and preserves verified source URLs", () => {
    const research = sampleResearch("Example");
    research.etymology.sources.push(source("https://invented.example/fake"));
    const normalized = normalizeEvidence(research, [
      { url: "https://example.com/archive/surnames", title: "Archive" },
    ]);
    expect(normalized.etymology.sources).toHaveLength(1);
    expect(normalized.etymology.sources[0]?.url).toBe(
      "https://example.com/archive/surnames",
    );
  });

  test("keeps probable origin separate from modern distribution and family branch", () => {
    const research = sampleResearch("Example", {
      countryOrRegion: "Peru",
      provinceOrDepartment: "Cajamarca",
      locality: "",
      approximatePeriod: "Around 1880",
    });
    expect(research.probableOrigin.value?.country).toBe("Portugal");
    expect(research.probableOrigin.value?.countryCode).toBe("PT");
    expect(research.currentDistribution[0]?.place.country).toBe("Portugal");
    expect(research.familyBranch?.place.country).toBe("Peru");
  });
});
