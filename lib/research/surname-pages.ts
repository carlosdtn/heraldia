import "server-only";

import { z } from "zod";

import type { Locale } from "@/lib/i18n/messages";
import { isLocale } from "@/lib/i18n/messages";
import { surnameSlug } from "@/lib/schemas/input";
import {
  type SurnameResearch,
  surnameResearchSchema,
} from "@/lib/schemas/research";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const slugSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const surnamePageRowSchema = z.object({
  slug: slugSchema,
  normalized_surname: z.string(),
  display_surname: z.string(),
  research: z.unknown().nullable(),
  research_created_at: z.string().nullable(),
  research_expires_at: z.string().nullable(),
});

export type SurnamePage = {
  slug: string;
  normalizedSurname: string;
  displaySurname: string;
  research: SurnameResearch | null;
  researchCreatedAt: string | null;
  researchExpiresAt: string | null;
};

export async function registerSurnamePage(
  normalizedSurname: string,
  displaySurname: string,
): Promise<string | null> {
  const baseSlug = surnameSlug(displaySurname);
  if (!baseSlug) return null;
  try {
    const { data, error } = await createSupabaseAdmin().rpc(
      "register_heraldia_surname_page",
      {
        p_normalized_surname: normalizedSurname,
        p_display_surname: displaySurname,
        p_base_slug: baseSlug,
      },
    );
    if (error || !data) {
      console.error("[surname-pages] registration failed", error);
      return null;
    }
    const parsed = slugSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.error("[surname-pages] registration threw", error);
    return null;
  }
}

export async function getSurnamePage(
  slug: string,
  locale: Locale,
): Promise<SurnamePage | null> {
  const parsedSlug = slugSchema.safeParse(slug);
  if (!parsedSlug.success) return null;
  try {
    const { data, error } = await createSupabaseAdmin().rpc(
      "read_heraldia_surname_page",
      { p_slug: parsedSlug.data, p_locale: locale },
    );
    if (error || !data?.[0]) return null;
    const row = surnamePageRowSchema.safeParse(data[0]);
    if (!row.success) return null;
    const research = surnameResearchSchema.safeParse(row.data.research);
    return {
      slug: row.data.slug,
      normalizedSurname: row.data.normalized_surname,
      displaySurname: row.data.display_surname,
      research: research.success
        ? { ...research.data, familyBranch: null }
        : null,
      researchCreatedAt: row.data.research_created_at,
      researchExpiresAt: row.data.research_expires_at,
    };
  } catch (error) {
    console.error("[surname-pages] read threw", error);
    return null;
  }
}

export async function getSurnamePageByNormalizedSurname(
  normalizedSurname: string,
  locale: Locale,
) {
  try {
    const { data, error } = await createSupabaseAdmin()
      .from("heraldia_surname_pages")
      .select("slug")
      .eq("normalized_surname", normalizedSurname)
      .maybeSingle();
    if (error || !data) return null;
    return getSurnamePage(data.slug, locale);
  } catch (error) {
    console.error("[surname-pages] normalized lookup threw", error);
    return null;
  }
}

export async function listSurnamePages() {
  try {
    const { data, error } = await createSupabaseAdmin().rpc(
      "list_heraldia_surname_pages",
    );
    if (error || !data) return [];
    return data.flatMap((row) => {
      const slug = slugSchema.safeParse(row.slug);
      return slug.success && isLocale(row.locale)
        ? [
            {
              slug: slug.data,
              locale: row.locale,
              updatedAt: row.updated_at,
            },
          ]
        : [];
    });
  } catch (error) {
    console.error("[surname-pages] list threw", error);
    return [];
  }
}
