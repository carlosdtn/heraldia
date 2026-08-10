import "server-only";

import { getEnv } from "@/lib/config/env";
import type { Locale } from "@/lib/i18n/messages";
import type { HeraldiaStyle } from "@/lib/schemas/input";
import {
  type SurnameResearch,
  surnameResearchSchema,
} from "@/lib/schemas/research";
import {
  type VisualBrief,
  visualBriefSchema,
} from "@/lib/schemas/visual-brief";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

// The shared tier from AGENTS.md. Two invariants hold this apart from user
// data, and both are enforced here rather than trusted to callers:
//
//   1. The key is the normalized surname plus output language.
//   2. `familyBranch` — the only user-declared field in a research object — is
//      stripped before the row is written, and re-supplied by the caller on
//      read. Nothing one visitor typed can reach another.
//
// The cache is an optimization, never a dependency: every failure path here
// degrades to a live model call instead of failing the request.

function ttlDays() {
  return getEnv().RESEARCH_CACHE_TTL_DAYS;
}

function enabled() {
  return getEnv().RESEARCH_CACHE_ENABLED === "true";
}

export async function readCachedResearch(
  normalizedSurname: string,
  locale: Locale,
): Promise<SurnameResearch | null> {
  if (!enabled()) return null;
  try {
    const { data, error } = await createSupabaseAdmin().rpc(
      "read_heraldia_research_cache",
      { p_normalized_surname: normalizedSurname, p_locale: locale },
    );
    // A miss and a broken cache both fall through to a live call, but only one
    // of them is a problem, so they must not look identical in the logs.
    if (error) {
      console.error("[research-cache] read failed", error);
      return null;
    }
    if (!data?.[0]) return null;

    // Re-validated rather than trusted: the row was written by an older
    // deployment whose schema may not match the current one. A stale shape is
    // a miss, not a crash.
    const parsed = surnameResearchSchema.safeParse(data[0].research);
    if (!parsed.success) {
      console.warn(
        `[research-cache] discarding unparseable entry surname=${normalizedSurname}`,
      );
      return null;
    }
    return parsed.data;
  } catch (error) {
    console.error("[research-cache] read failed", error);
    return null;
  }
}

export async function writeCachedResearch(
  research: SurnameResearch,
  locale: Locale,
) {
  if (!enabled()) return;
  try {
    // Stripped at the boundary so no call site can leak user-declared context
    // into the shared tier, even by mistake.
    const shareable: SurnameResearch = { ...research, familyBranch: null };
    const { error } = await createSupabaseAdmin().rpc(
      "write_heraldia_research_cache",
      {
        p_normalized_surname: research.normalizedSurname,
        p_locale: locale,
        p_research: shareable,
        p_research_model: getEnv().RESEARCH_MODEL,
        p_ttl_days: ttlDays(),
      },
    );
    if (error) console.error("[research-cache] write failed", error);
  } catch (error) {
    console.error("[research-cache] write threw", error);
  }
}

// The brief carries no user-declared field — build-visual-brief.ts withholds
// familyBranch from the model precisely so this stays true — so unlike the
// research payload there is nothing to strip before sharing it.

export async function readCachedVisualBrief(
  normalizedSurname: string,
  style: HeraldiaStyle,
  locale: Locale,
): Promise<VisualBrief | null> {
  if (!enabled()) return null;
  try {
    const { data, error } = await createSupabaseAdmin().rpc(
      "read_heraldia_visual_brief_cache",
      {
        p_normalized_surname: normalizedSurname,
        p_style: style,
        p_locale: locale,
      },
    );
    if (error) {
      console.error("[visual-brief-cache] read failed", error);
      return null;
    }
    if (!data?.[0]) return null;

    const parsed = visualBriefSchema.safeParse(data[0].visual_brief);
    if (!parsed.success) {
      console.warn(
        `[visual-brief-cache] discarding unparseable entry surname=${normalizedSurname} style=${style}`,
      );
      return null;
    }
    return parsed.data;
  } catch (error) {
    console.error("[visual-brief-cache] read threw", error);
    return null;
  }
}

export async function writeCachedVisualBrief(
  normalizedSurname: string,
  style: HeraldiaStyle,
  locale: Locale,
  visualBrief: VisualBrief,
) {
  if (!enabled()) return;
  try {
    const { error } = await createSupabaseAdmin().rpc(
      "write_heraldia_visual_brief_cache",
      {
        p_normalized_surname: normalizedSurname,
        p_style: style,
        p_locale: locale,
        p_visual_brief: visualBrief,
        p_research_model: getEnv().RESEARCH_MODEL,
        p_ttl_days: ttlDays(),
      },
    );
    if (error) console.error("[visual-brief-cache] write failed", error);
  } catch (error) {
    console.error("[visual-brief-cache] write threw", error);
  }
}
