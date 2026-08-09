import type { HeraldiaStyle } from "@/lib/schemas/input";

export const STYLE_RULES: Record<HeraldiaStyle, string> = {
  "traditional-heraldic":
    "Use restrained heraldic balance, flat shapes, clear divisions, and controlled ornamentation without copying any existing arms.",
  "iberian-medieval":
    "Use flat medieval Iberian visual rhythm, stylized forms, limited ornamentation, and manuscript or stone-carving references.",
  "contemporary-minimal":
    "Reduce the composition to clean geometry, generous negative space, and a contemporary emblem with no corporate branding cues.",
  "epic-fantasy":
    "Use dramatic but controlled craft detail and rich material texture; keep all historical claims and symbols unchanged and avoid fictional genealogy.",
};

export function periodStyleRule(period?: string | null) {
  const text = period?.toLowerCase() ?? "";
  const year = Number(text.match(/\b(1[0-9]{3}|20[0-9]{2})\b/)?.[1]);
  if (year && year < 1200)
    return "Simple geometry, minimal ornament, stone-carving references.";
  if (year && year < 1500)
    return "Strong flat divisions and controlled medieval ornament.";
  if (year && year < 1700)
    return "Balanced symmetry and restrained Renaissance engraving.";
  if (year && year < 1850)
    return "Ceremonial geometry with moderate engraved flourishes.";
  if (year && year < 1950)
    return "Formal archival emblem with restrained ornament.";
  if (year >= 1950) return "Simplified modern geometry and minimal ornament.";
  return "Use the documented or probable period conservatively; do not invent period detail.";
}
