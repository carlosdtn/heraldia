import { z } from "zod";

import {
  absent,
  evidenceSourceSchema,
  geographicPlaceOutputSchema,
  geographicPlaceSchema,
} from "@/lib/schemas/research";

export const visualSymbolSchema = z.object({
  name: z.string().min(1).max(100),
  visualDescription: z.string().min(1).max(600),
  meaning: z.string().min(1).max(500),
  reasonForSelection: z.string().min(1).max(700),
  confidence: z.enum(["high", "medium", "low", "unknown"]),
  context: z.enum([
    "surname-origin",
    "family-branch",
    "cultural-interpretation",
  ]),
  basedOnSources: z.array(evidenceSourceSchema).max(8),
});

export const visualColorSchema = z.object({
  name: z.string().min(1).max(80),
  hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  meaning: z.string().min(1).max(300),
  reasonForSelection: z.string().min(1).max(400),
});

export const visualBriefSchema = z.object({
  surname: z.string().min(2).max(60),
  emblemType: z.enum([
    "heraldic-shield",
    "seal",
    "medallion",
    "geometric-emblem",
    "textile-emblem",
    "modern-family-mark",
  ]),
  culturalReference: z.string().min(1).max(800),
  historicalPeriod: absent(z.string().max(160)),
  region: absent(geographicPlaceSchema),
  primarySymbols: z.array(visualSymbolSchema).min(1).max(4),
  secondarySymbols: z.array(visualSymbolSchema).max(4),
  colors: z.array(visualColorSchema).min(2).max(6),
  materials: z.array(z.string().max(100)).max(8),
  patterns: z.array(z.string().max(200)).max(8),
  composition: z.string().min(1).max(800),
  avoid: z.array(z.string().max(200)).max(20),
  rationale: z.string().min(1).max(1600),
  imagePrompt: z.string().min(1).max(12_000),
});

export const visualBriefOutputSchema = visualBriefSchema.extend({
  region: absent(geographicPlaceOutputSchema),
});

export type VisualBrief = z.infer<typeof visualBriefSchema>;
export type VisualSymbol = z.infer<typeof visualSymbolSchema>;
