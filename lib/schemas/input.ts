import { z } from "zod";

export const STYLE_VALUES = [
  "traditional-heraldic",
  "iberian-medieval",
  "contemporary-minimal",
  "epic-fantasy",
] as const;

export const STYLE_LABELS: Record<(typeof STYLE_VALUES)[number], string> = {
  "traditional-heraldic": "Traditional heraldic",
  "iberian-medieval": "Medieval Iberian",
  "contemporary-minimal": "Contemporary minimal",
  "epic-fantasy": "Epic fantasy",
};

const surnamePattern = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u;
const instructionPattern =
  /\b(ignore|disregard|override|system prompt|developer message|instructions?|olvida|ignora|instrucciones?)\b/i;
const urlPattern = /(?:https?:\/\/|www\.|\.[a-z]{2,}(?:\/|$))/i;

export function normalizeSpaces(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeSurnameForSearch(value: string) {
  return normalizeSpaces(value).normalize("NFKC").toLocaleLowerCase("en");
}

// A URL-safe slug for surnames in Spanish and other Latin-script languages.
// NFD decomposes each accented letter into a base letter plus a combining
// mark (é -> e + ´, ñ -> n + ~), so stripping combining marks is enough to
// drop the accent and gives a clean ASCII link instead of a percent-encoded
// one -- "Muñoz" -> "munoz", "Peña" -> "pena", "García López" -> "garcia-lopez".
export function surnameSlug(value: string) {
  return normalizeSpaces(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const surnameSchema = z
  .string()
  .transform(normalizeSpaces)
  .pipe(
    z
      .string()
      .min(2, "Each surname must contain at least 2 characters.")
      .max(60, "Each surname must contain at most 60 characters.")
      .regex(
        surnamePattern,
        "Use letters, spaces, hyphens, or apostrophes only.",
      )
      .refine((value) => !urlPattern.test(value), "URLs are not allowed.")
      .refine(
        (value) => !instructionPattern.test(value),
        "Instructions are not valid surnames.",
      ),
  );

const optionalContextText = z
  .string()
  .transform(normalizeSpaces)
  .pipe(
    z
      .string()
      .max(80)
      .refine((value) => !urlPattern.test(value), "URLs are not allowed.")
      .refine((value) => !/[<>{}`]/.test(value), "Code is not allowed."),
  )
  .optional()
  .or(z.literal(""));

export const familyContextSchema = z.object({
  countryOrRegion: optionalContextText,
  provinceOrDepartment: optionalContextText,
  locality: optionalContextText,
  approximatePeriod: z
    .string()
    .transform(normalizeSpaces)
    .pipe(
      z
        .string()
        .max(40)
        .refine((value) => !/[<>{}`]/.test(value)),
    )
    .optional()
    .or(z.literal("")),
});

export const heraldiaInputSchema = z.object({
  surname: surnameSchema,
  familyContext: familyContextSchema,
  style: z.enum(STYLE_VALUES),
  locale: z.enum(["en", "es"]).default("en"),
});

export type HeraldiaInput = z.infer<typeof heraldiaInputSchema>;
export type HeraldiaStyle = z.infer<typeof heraldiaInputSchema>["style"];
export type FamilyContext = z.infer<typeof familyContextSchema>;
