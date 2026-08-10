import type { Locale } from "@/lib/i18n/messages";
import type { FamilyContext } from "@/lib/schemas/input";
import type { GeographicPlace, SurnameResearch } from "@/lib/schemas/research";

// Absence is modelled as an explicit value rather than a missing key, so
// fixtures spell out the fields they leave empty.
const place = (values: Partial<GeographicPlace> = {}): GeographicPlace => ({
  country: null,
  countryCode: null,
  region: null,
  provinceOrDepartment: null,
  locality: null,
  coordinates: null,
  ...values,
});

export function sampleResearch(
  surname: string,
  familyContext?: FamilyContext,
  locale: Locale = "en",
): SurnameResearch {
  const es = locale === "es";
  const source = {
    title: es
      ? "Archivo regional sintético de prueba"
      : "Synthetic regional archive fixture",
    url: "https://example.com/archive/surnames",
    publisher: es ? "Archivo de prueba" : "Example fixture archive",
    sourceType: "archive" as const,
    retrievedAt: "2026-01-01T00:00:00.000Z",
  };
  const claim = <T>(value: T, explanation: string) => ({
    value,
    confidence: "high" as const,
    claimType: "documented" as const,
    explanation,
    sources: [source],
  });

  return {
    surname,
    normalizedSurname: surname.normalize("NFKC").toLocaleLowerCase("en"),
    variants: claim(
      [surname],
      es
        ? "Este fixture sintético conserva la escritura ingresada."
        : "This synthetic fixture preserves the entered spelling.",
    ),
    linguisticOrigin: claim(
      es
        ? "Fixture sintético de lengua romance"
        : "Synthetic Romance-language fixture",
      es
        ? "Contexto lingüístico usado solo para pruebas."
        : "Fixture-only linguistic context.",
    ),
    surnameType: claim(
      "habitational",
      es
        ? "Clasificación usada solo para pruebas."
        : "Fixture-only classification.",
    ),
    etymology: claim(
      es
        ? "Un apellido sintético derivado de un lugar, usado para probar Heraldia sin formular una afirmación histórica real."
        : "A synthetic place-derived surname used to test Heraldia without making a real historical claim.",
      es
        ? "Esta afirmación existe únicamente en modo de pruebas."
        : "This statement exists only in fixture mode.",
    ),
    probableOrigin: claim(
      place({
        country: "Portugal",
        countryCode: "PT",
        region: "North Valley",
        coordinates: { latitude: 39.5, longitude: -8.0 },
      }),
      es
        ? "Contexto geográfico sintético para desarrollo local."
        : "Synthetic geographic context for local development.",
    ),
    earliestReference: claim(
      {
        year: 1720,
        century: null,
        period: "Early eighteenth century",
        place: null,
        description: es
          ? "Entrada sintética de archivo."
          : "Synthetic archive entry.",
      },
      es ? "Referencia fechada sintética." : "Synthetic dated reference.",
    ),
    currentDistribution: [
      {
        place: place({ country: "Portugal", countryCode: "PT" }),
        incidence: null,
        frequency: es ? "Distribución de prueba" : "Fixture distribution",
        referenceYear: null,
        source,
      },
    ],
    migrationNotes: claim(
      [
        es
          ? "Migración sintética del Valle Norte a la Costa Sur."
          : "Synthetic migration from North Valley to South Coast.",
      ],
      es ? "Nota de prueba." : "Fixture note.",
    ),
    culturalContext: claim(
      es
        ? ["Talla geométrica en piedra", "grabado de archivo sobrio"]
        : ["Geometric stone carving", "restrained archival engraving"],
      es ? "Contexto visual de prueba." : "Fixture visual context.",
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
          explanation: es
            ? "Contexto familiar declarado por la persona; no modifica el origen del apellido."
            : "Family context declared by the user; it does not alter the surname origin.",
        }
      : null,
    contradictions: [],
    researchSummary: es
      ? `Investigación de prueba para ${surname}. Son datos sintéticos de desarrollo, no evidencia histórica.`
      : `Fixture research for ${surname}. This is synthetic development data, not historical evidence.`,
  };
}
