import type { FamilyContext } from "@/lib/schemas/input";
import type { GeographicPlace, SurnameResearch } from "@/lib/schemas/research";

const source = {
  title: "Synthetic regional archive fixture",
  url: "https://example.com/archive/surnames",
  publisher: "Example fixture archive",
  sourceType: "archive" as const,
  retrievedAt: "2026-01-01T00:00:00.000Z",
};

// Absence is modelled as an explicit value rather than a missing key, so
// fixtures spell out the fields they leave empty.
const place = (values: Partial<GeographicPlace> = {}): GeographicPlace => ({
  country: null,
  region: null,
  provinceOrDepartment: null,
  locality: null,
  coordinates: null,
  ...values,
});

const claim = <T>(value: T, explanation: string) => ({
  value,
  confidence: "high" as const,
  claimType: "documented" as const,
  explanation,
  sources: [source],
});

export function sampleResearch(
  surname: string,
  familyContext?: FamilyContext,
): SurnameResearch {
  return {
    surname,
    normalizedSurname: surname.normalize("NFKC").toLocaleLowerCase("en"),
    variants: claim(
      [surname],
      "This synthetic fixture preserves the entered spelling.",
    ),
    linguisticOrigin: claim(
      "Synthetic Romance-language fixture",
      "Fixture-only linguistic context.",
    ),
    surnameType: claim("habitational", "Fixture-only classification."),
    etymology: claim(
      "A synthetic place-derived surname used to test Heraldia without making a real historical claim.",
      "This statement exists only in fixture mode.",
    ),
    probableOrigin: claim(
      place({
        country: "Exampleland",
        region: "North Valley",
        coordinates: { latitude: 43.3, longitude: -4.2 },
      }),
      "Synthetic geographic context for local development.",
    ),
    earliestReference: claim(
      {
        year: 1720,
        century: null,
        period: "Early eighteenth century",
        place: null,
        description: "Synthetic archive entry.",
      },
      "Synthetic dated reference.",
    ),
    currentDistribution: [
      {
        place: place({ country: "Exampleland" }),
        incidence: null,
        frequency: "Fixture distribution",
        referenceYear: null,
        source,
      },
    ],
    migrationNotes: claim(
      ["Synthetic migration from North Valley to South Coast."],
      "Fixture note.",
    ),
    culturalContext: claim(
      ["Geometric stone carving", "restrained archival engraving"],
      "Fixture visual context.",
    ),
    heraldicReferences: [],
    familyBranch: familyContext?.countryOrRegion
      ? {
          place: place({
            country: familyContext.countryOrRegion,
            provinceOrDepartment: familyContext.provinceOrDepartment || null,
            locality: familyContext.locality || null,
          }),
          approximatePeriod: familyContext.approximatePeriod || null,
          declaredByUser: true,
          explanation:
            "Family context declared by the user; it does not alter the surname origin.",
        }
      : null,
    contradictions: [],
    researchSummary: `Fixture research for ${surname}. This is synthetic development data, not historical evidence.`,
  };
}
