import { z } from "zod";

import { STYLE_VALUES } from "@/lib/schemas/input";
import { surnameResearchSchema } from "@/lib/schemas/research";
import { visualBriefSchema } from "@/lib/schemas/visual-brief";

export const safeErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  retryable: z.boolean(),
});

export const researchItemSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("fulfilled"),
    surname: z.string(),
    locale: z.enum(["en", "es"]).default("en"),
    slug: z.string().nullable().default(null),
    research: surnameResearchSchema,
    visualBrief: visualBriefSchema,
  }),
  z.object({
    status: z.literal("rejected"),
    surname: z.string(),
    error: safeErrorSchema,
  }),
]);

export const researchResponseSchema = z.object({
  results: z.array(researchItemSchema).length(1),
  disclaimer: z.string(),
});

export const generateEmblemRequestSchema = z.object({
  visualBrief: visualBriefSchema,
  style: z.enum(STYLE_VALUES),
  locale: z.enum(["en", "es"]).default("en"),
  variationInstruction: z
    .string()
    .trim()
    .max(180)
    .refine(
      (value) => !/(?:https?:\/\/|<|>|\{|\}|```)/i.test(value),
      "Invalid variation instruction.",
    )
    .nullable()
    .optional(),
  // False (the default) means "give me the canonical emblem for this
  // surname+style if one already exists" -- /api/generate-emblem checks the
  // persisted table before calling the model. "Create another version" sets
  // this true to force a fresh generation instead of getting the same
  // cached result back.
  regenerate: z.boolean().optional().default(false),
});

export const generatedEmblemSchema = z.object({
  surname: z.string(),
  locale: z.enum(["en", "es"]).default("en"),
  imageBase64: z.string().min(80),
  mimeType: z.literal("image/png"),
  // Informational label echoed back to the client. Kept as a plain string so a
  // draft saved under an older image model still parses after a model switch.
  model: z.string().min(1),
  visualBrief: visualBriefSchema,
  // Null when persistence is disabled/unavailable or the save failed — the
  // emblem itself is never blocked on this. Defaulted so drafts saved before
  // this field existed still parse.
  id: z.uuid().nullable().default(null),
});

export const publishEmblemRequestSchema = generatedEmblemSchema
  .omit({ id: true })
  .extend({
    imageBase64: z.string().min(80).max(7_000_000),
    style: z.enum(STYLE_VALUES),
  });

export const publishEmblemResponseSchema = z.object({ id: z.uuid() });

export const localDraftEmblemSchema = generatedEmblemSchema
  .omit({ imageBase64: true })
  .extend({ imageKey: z.string().min(1).nullable() });

export const localDraftSchema = z.object({
  version: z.literal(3),
  createdAt: z.iso.datetime(),
  input: z.unknown(),
  results: z.array(researchItemSchema).length(1),
  emblems: z.record(z.string(), localDraftEmblemSchema),
});

export type SafeError = z.infer<typeof safeErrorSchema>;
export type ResearchItem = z.infer<typeof researchItemSchema>;
export type ResearchResponse = z.infer<typeof researchResponseSchema>;
export type GeneratedEmblem = z.infer<typeof generatedEmblemSchema>;
export type LocalDraft = z.infer<typeof localDraftSchema>;
