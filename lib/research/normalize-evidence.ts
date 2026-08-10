import { scoreConfidence } from "@/lib/research/confidence";
import {
  canonicalSourceUrl,
  classifySource,
} from "@/lib/research/source-policy";
import type { EvidenceSource, SurnameResearch } from "@/lib/schemas/research";
import { surnameResearchSchema } from "@/lib/schemas/research";

export type ProviderSource = { url: string; title?: string };

type Claim = {
  value?: unknown;
  confidence: "high" | "medium" | "low" | "unknown";
  sources: EvidenceSource[];
};

export function providerEvidenceSources(
  sources: ProviderSource[],
  retrievedAt = new Date().toISOString(),
) {
  const unique = new Map<string, EvidenceSource>();
  for (const source of sources) {
    try {
      const url = canonicalSourceUrl(source.url);
      const title = source.title?.trim() || new URL(url).hostname;
      unique.set(url, {
        title,
        url,
        publisher: new URL(url).hostname.replace(/^www\./, ""),
        sourceType: classifySource(url, title),
        retrievedAt,
      });
    } catch {}
  }
  return unique;
}

function normalizeClaim<T extends Claim>(
  claim: T,
  allowed: Map<string, EvidenceSource>,
): T {
  const sources = claim.sources.flatMap((source) => {
    try {
      const verified = allowed.get(canonicalSourceUrl(source.url));
      return verified ? [verified] : [];
    } catch {
      return [];
    }
  });
  return {
    ...claim,
    sources,
    confidence: scoreConfidence(claim.value, sources),
  };
}

// Every source cited anywhere in a normalized SurnameResearch, keyed by
// canonical URL. Used to verify citations a model makes *after* research is
// normalized (e.g. in the visual brief) against evidence that is already
// known-good, instead of trusting the model to reproduce a full source object
// (title, publisher, sourceType, retrievedAt) byte-for-byte.
export function collectVerifiedSources(
  research: SurnameResearch,
): Map<string, EvidenceSource> {
  const collected = new Map<string, EvidenceSource>();
  const add = (source: EvidenceSource) => {
    try {
      collected.set(canonicalSourceUrl(source.url), source);
    } catch {}
  };
  for (const claim of [
    research.variants,
    research.linguisticOrigin,
    research.surnameType,
    research.etymology,
    research.probableOrigin,
    research.earliestReference,
    research.migrationNotes,
    research.culturalContext,
  ]) {
    for (const source of claim.sources) add(source);
  }
  for (const entry of research.currentDistribution) add(entry.source);
  for (const reference of research.heraldicReferences) {
    for (const source of reference.sources) add(source);
  }
  return collected;
}

export function normalizeEvidence(
  untrusted: SurnameResearch,
  providerSources: ProviderSource[],
): SurnameResearch {
  const parsed = surnameResearchSchema.parse(untrusted);
  const allowed = providerEvidenceSources(providerSources);
  const normalize = <T extends Claim>(claim: T) =>
    normalizeClaim(claim, allowed);
  const currentDistribution = parsed.currentDistribution.flatMap((entry) => {
    try {
      const verified = allowed.get(canonicalSourceUrl(entry.source.url));
      return verified ? [{ ...entry, source: verified }] : [];
    } catch {
      return [];
    }
  });
  const heraldicReferences = parsed.heraldicReferences.flatMap((reference) => {
    const sources = normalizeClaim(
      {
        value: reference.description,
        confidence: "medium",
        sources: reference.sources,
      },
      allowed,
    ).sources;
    return sources.length ? [{ ...reference, sources }] : [];
  });

  return surnameResearchSchema.parse({
    ...parsed,
    variants: normalize(parsed.variants),
    linguisticOrigin: normalize(parsed.linguisticOrigin),
    surnameType: normalize(parsed.surnameType),
    etymology: normalize(parsed.etymology),
    probableOrigin: normalize(parsed.probableOrigin),
    earliestReference: normalize(parsed.earliestReference),
    migrationNotes: normalize(parsed.migrationNotes),
    culturalContext: normalize(parsed.culturalContext),
    currentDistribution,
    heraldicReferences,
  });
}
