import { isStrongSource, sourceDomain } from "@/lib/research/source-policy";
import type { Confidence, EvidenceSource } from "@/lib/schemas/research";

export function scoreConfidence(
  value: unknown,
  sources: EvidenceSource[],
): Confidence {
  if (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  ) {
    return "unknown";
  }

  const independentDomains = new Set(sources.map(sourceDomain));
  if (sources.some(isStrongSource) || independentDomains.size >= 2)
    return "high";
  if (sources.length >= 1) return "medium";
  return "low";
}

export function lowerConfidence(confidence: Confidence): Confidence {
  if (confidence === "high") return "medium";
  if (confidence === "medium") return "low";
  return confidence;
}
