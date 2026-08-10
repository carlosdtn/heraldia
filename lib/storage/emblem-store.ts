import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";
import type { Locale } from "@/lib/i18n/messages";
import {
  type HeraldiaStyle,
  normalizeSurnameForSearch,
} from "@/lib/schemas/input";
import {
  type VisualBrief,
  visualBriefSchema,
} from "@/lib/schemas/visual-brief";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const BUCKET = "heraldia-emblems";

const emblemRowSchema = z.object({
  id: z.uuid(),
  surname: z.string(),
  style: z.string(),
  visual_brief: visualBriefSchema,
  model: z.string(),
  emblem_kind: z.enum(["canonical", "personal"]),
  content_locale: z.enum(["en", "es"]).nullable(),
  shareable_at: z.iso.datetime({ offset: true }).nullable(),
  created_at: z.iso.datetime({ offset: true }),
});

export type EmblemRecord = z.infer<typeof emblemRowSchema>;

function objectPath(id: string) {
  return `${id}.png`;
}

// Saving is best-effort: the emblem has already been generated and returned
// to the caller by the time this runs, so a persistence failure must not fail
// the request. It only means no share link is available for this emblem.
async function insertEmblem(input: {
  surname: string;
  style: HeraldiaStyle;
  visualBrief: VisualBrief;
  model: string;
  imageBase64: string;
  kind: "canonical" | "personal";
  locale: Locale;
  shareableAt: string | null;
}): Promise<string | null> {
  try {
    const admin = createSupabaseAdmin();
    const { data: row, error: insertError } = await admin
      .from("heraldia_emblems")
      .insert({
        surname: input.surname,
        normalized_surname: normalizeSurnameForSearch(input.surname),
        style: input.style,
        visual_brief: input.visualBrief,
        model: input.model,
        emblem_kind: input.kind,
        content_locale: input.locale,
        shareable_at: input.shareableAt,
      })
      .select("id")
      .single();
    if (insertError || !row) {
      console.error("[emblem-store] insert failed", insertError);
      return null;
    }

    const bytes = Buffer.from(input.imageBase64, "base64");
    const { error: uploadError } = await admin.storage
      .from(BUCKET)
      .upload(objectPath(row.id), bytes, {
        contentType: "image/png",
        upsert: false,
      });
    if (uploadError) {
      console.error("[emblem-store] upload failed", uploadError);
      // A row with no image is not shareable; drop it rather than leaving an
      // id that 404s forever.
      await admin.from("heraldia_emblems").delete().eq("id", row.id);
      return null;
    }

    return row.id;
  } catch (error) {
    console.error("[emblem-store] save threw", error);
    return null;
  }
}

// Canonical images are shared cache artifacts derived only from the shared
// visual brief. They can be reused for the same surname+style, but do not get
// a public /e/[id] page unless a visitor explicitly publishes a copy.
export function saveCanonicalEmblem(
  input: Omit<Parameters<typeof insertEmblem>[0], "kind" | "shareableAt">,
) {
  return insertEmblem({
    ...input,
    kind: "canonical",
    shareableAt: null,
  });
}

// Personal generations cross the public boundary only through this function,
// called by the explicit Share action. The stored visual brief cannot contain
// family context, and the PNG lives in the private Storage bucket.
export function publishEmblem(
  input: Omit<Parameters<typeof insertEmblem>[0], "kind" | "shareableAt">,
) {
  return insertEmblem({
    ...input,
    kind: "personal",
    shareableAt: new Date().toISOString(),
  });
}

// The first row ever created for a given (surname, style) is treated as the
// canonical, reusable answer, so a repeat request for the same pair -- from
// anyone, not just the original requester -- can skip the model entirely.
// "Create another version" bypasses this at the call site instead of here.
export async function findCanonicalEmblem(
  normalizedSurname: string,
  style: HeraldiaStyle,
): Promise<EmblemRecord | null> {
  try {
    const { data, error } = await createSupabaseAdmin()
      .from("heraldia_emblems")
      .select(
        "id, surname, style, visual_brief, model, emblem_kind, content_locale, shareable_at, created_at",
      )
      .eq("normalized_surname", normalizedSurname)
      .eq("style", style)
      .eq("emblem_kind", "canonical")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    const parsed = emblemRowSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.error("[emblem-store] canonical lookup failed", error);
    return null;
  }
}

async function fetchEmblemRow(id: string): Promise<EmblemRecord | null> {
  try {
    const { data, error } = await createSupabaseAdmin()
      .from("heraldia_emblems")
      .select(
        "id, surname, style, visual_brief, model, emblem_kind, content_locale, shareable_at, created_at",
      )
      .eq("id", id)
      .not("shareable_at", "is", null)
      .maybeSingle();
    if (error || !data) return null;
    const parsed = emblemRowSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.error("[emblem-store] read failed", error);
    return null;
  }
}

// The row is immutable once created (no update grant on the table, see the
// migration), so it can be cached indefinitely per id with no staleness to
// worry about -- `/e/[id]`, its metadata, and its OG image all call this. Only
// a redeploy ever clears it.
const cachedEmblemRow = unstable_cache(fetchEmblemRow, ["emblem-row"], {
  revalidate: false,
});

export async function getEmblem(id: string): Promise<EmblemRecord | null> {
  if (!z.uuid().safeParse(id).success) return null;
  return cachedEmblemRow(id);
}

// Deliberately NOT wrapped in unstable_cache like the row above: a PNG can run
// a few MB as base64, and Next's Data Cache has a documented per-entry size
// ceiling on some deployment targets that a large emblem could exceed. The
// immutable Cache-Control header on /api/emblem/[id] already caches this at
// the CDN/browser instead, which is the right layer for a binary this size.
export async function getEmblemImageBytes(
  id: string,
): Promise<Uint8Array | null> {
  if (!z.uuid().safeParse(id).success) return null;
  try {
    const { data, error } = await createSupabaseAdmin()
      .storage.from(BUCKET)
      .download(objectPath(id));
    if (error || !data) return null;
    return new Uint8Array(await data.arrayBuffer());
  } catch (error) {
    console.error("[emblem-store] image read failed", error);
    return null;
  }
}
