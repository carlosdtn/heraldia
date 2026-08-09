import type { SurnameResearch } from "@/lib/schemas/research";

export function contradictionNotice(research: SurnameResearch) {
  if (research.contradictions.length === 0) return undefined;
  return `${research.contradictions.length} source conflict${research.contradictions.length === 1 ? "" : "s"} should be considered when reading this result.`;
}
