import { z } from "zod";

export const confidenceSchema = z.enum(["high", "medium", "low", "unknown"]);
export const claimTypeSchema = z.enum([
  "documented",
  "secondary",
  "inference",
  "user-provided",
  "unknown",
]);

// This schema is sent to OpenAI as a structured-output JSON Schema, and strict
// mode rejects `format: "uri"` — which is exactly what z.url() emits. Validate
// with a refinement instead: same guarantee, no `format` keyword in the output.
export const evidenceUrlSchema = z
  .string()
  .min(1)
  .max(2048)
  .refine((value) => {
    try {
      const { protocol } = new URL(value);
      return protocol === "http:" || protocol === "https:";
    } catch {
      return false;
    }
  }, "Source URLs must be absolute http(s) URLs.");

// OpenAI strict mode requires every property to appear in `required`, so an
// omitted key is not expressible: absent evidence is an explicit null. Kept as
// null on the way out too, so a parsed result can be fed back through the
// schema unchanged — a transform to undefined would break that round-trip.
export function absent<T extends z.ZodType>(schema: T) {
  return schema.nullable();
}

const countryCodeSchema = absent(z.string().regex(/^[A-Z]{2}$/));

export const evidenceSourceSchema = z.object({
  title: z.string().min(1).max(240),
  url: evidenceUrlSchema,
  publisher: absent(z.string().max(160)),
  sourceType: z.enum([
    "institutional",
    "dictionary",
    "archive",
    "academic",
    "genealogy",
    "statistical",
    "secondary",
  ]),
  retrievedAt: z.iso.datetime(),
});

export const geographicPlaceSchema = z.object({
  country: absent(z.string().max(100)),
  // Default keeps cached JSON and local drafts written before this field
  // parseable. The separate model schema below makes it required for new
  // structured output, because OpenAI strict mode rejects defaulted fields.
  countryCode: countryCodeSchema.default(null),
  region: absent(z.string().max(120)),
  provinceOrDepartment: absent(z.string().max(120)),
  locality: absent(z.string().max(120)),
  coordinates: absent(
    z.object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    }),
  ),
});

export function supportedClaimSchema<T extends z.ZodType>(valueSchema: T) {
  return z.object({
    value: absent(valueSchema),
    confidence: confidenceSchema,
    claimType: claimTypeSchema,
    explanation: z.string().min(1).max(300),
    sources: z.array(evidenceSourceSchema).max(3),
  });
}

export const historicalReferenceSchema = z.object({
  year: absent(z.number().int().min(1).max(new Date().getFullYear())),
  century: absent(z.string().max(60)),
  period: absent(z.string().max(120)),
  place: absent(geographicPlaceSchema),
  description: z.string().min(1).max(1000),
});

export const distributionEntrySchema = z.object({
  place: geographicPlaceSchema,
  incidence: absent(z.number().nonnegative()),
  frequency: absent(z.string().max(120)),
  referenceYear: absent(
    z.number().int().min(1000).max(new Date().getFullYear()),
  ),
  source: evidenceSourceSchema,
});

export const heraldicReferenceSchema = z.object({
  associatedLineage: absent(z.string().max(200)),
  place: absent(geographicPlaceSchema),
  period: absent(z.string().max(120)),
  description: z.string().min(1).max(1000),
  warning: z.string().min(1).max(500),
  sources: z.array(evidenceSourceSchema).min(1).max(3),
});

export const declaredFamilyContextSchema = z.object({
  place: geographicPlaceSchema,
  approximatePeriod: absent(z.string().max(80)),
  declaredByUser: z.literal(true),
  explanation: z.string().max(400),
});

export const surnameResearchSchema = z.object({
  surname: z.string().min(2).max(60),
  normalizedSurname: z.string().min(1).max(80),
  variants: supportedClaimSchema(z.array(z.string().max(80)).max(8)),
  linguisticOrigin: supportedClaimSchema(z.string().max(300)),
  surnameType: supportedClaimSchema(
    z.enum([
      "habitational",
      "patronymic",
      "occupational",
      "descriptive",
      "clan",
      "unknown",
    ]),
  ),
  etymology: supportedClaimSchema(z.string().max(400)),
  probableOrigin: supportedClaimSchema(geographicPlaceSchema),
  earliestReference: supportedClaimSchema(historicalReferenceSchema),
  currentDistribution: z.array(distributionEntrySchema).max(5),
  migrationNotes: supportedClaimSchema(z.array(z.string().max(200)).max(4)),
  culturalContext: supportedClaimSchema(z.array(z.string().max(200)).max(4)),
  heraldicReferences: z.array(heraldicReferenceSchema).max(3),
  familyBranch: absent(declaredFamilyContextSchema),
  contradictions: z.array(z.string().max(300)).max(4),
  researchSummary: z.string().min(1).max(600),
});

// OpenAI strict structured output requires every object property in its
// `required` array. The application schema above intentionally defaults the
// recently-added countryCode so older cached research and local drafts remain
// readable, but that default makes the AI SDK expose the field as optional.
// Use strict geographic variants only at the model boundary, then parse the
// result back through surnameResearchSchema as usual.
export const geographicPlaceOutputSchema = geographicPlaceSchema.extend({
  countryCode: countryCodeSchema,
});
const modelHistoricalReferenceSchema = historicalReferenceSchema.extend({
  place: absent(geographicPlaceOutputSchema),
});
const modelDistributionEntrySchema = distributionEntrySchema.extend({
  place: geographicPlaceOutputSchema,
});
const modelHeraldicReferenceSchema = heraldicReferenceSchema.extend({
  place: absent(geographicPlaceOutputSchema),
});
const modelDeclaredFamilyContextSchema = declaredFamilyContextSchema.extend({
  place: geographicPlaceOutputSchema,
});

export const surnameResearchOutputSchema = surnameResearchSchema.extend({
  probableOrigin: supportedClaimSchema(geographicPlaceOutputSchema),
  earliestReference: supportedClaimSchema(modelHistoricalReferenceSchema),
  currentDistribution: z.array(modelDistributionEntrySchema).max(5),
  heraldicReferences: z.array(modelHeraldicReferenceSchema).max(3),
  familyBranch: absent(modelDeclaredFamilyContextSchema),
});

export type Confidence = z.infer<typeof confidenceSchema>;
export type EvidenceSource = z.infer<typeof evidenceSourceSchema>;
export type GeographicPlace = z.infer<typeof geographicPlaceSchema>;
export type SurnameResearch = z.infer<typeof surnameResearchSchema>;
