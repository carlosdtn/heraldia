import type { EvidenceSource } from "@/lib/schemas/research";

const TYPE_RULES: Array<[RegExp, EvidenceSource["sourceType"]]> = [
  [
    /\.(gov|gob)(\.|\/)|government|ministry|institute of statistics/i,
    "institutional",
  ],
  [/archive|archives|archivo|arkiv/i, "archive"],
  [/\.edu(\.|\/)|journal|university|doi\.org/i, "academic"],
  [/dictionary|etymolog|onomastic|diccionario/i, "dictionary"],
  [/statistics|census|estad[ií]st/i, "statistical"],
  [/familysearch\.org/i, "genealogy"],
  [/forebears\.io|wikipedia\.org/i, "secondary"],
];

export function canonicalSourceUrl(value: string) {
  const url = new URL(value);
  url.hash = "";
  url.searchParams.sort();
  return url.toString().replace(/\/$/, "");
}

export function classifySource(
  url: string,
  title: string,
): EvidenceSource["sourceType"] {
  const target = `${url} ${title}`;
  return (
    TYPE_RULES.find(([pattern]) => pattern.test(target))?.[1] ?? "secondary"
  );
}

export function sourceDomain(source: EvidenceSource) {
  return new URL(source.url).hostname.replace(/^www\./, "");
}

export function isStrongSource(source: EvidenceSource) {
  return [
    "institutional",
    "dictionary",
    "archive",
    "academic",
    "statistical",
  ].includes(source.sourceType);
}
