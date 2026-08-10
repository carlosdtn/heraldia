import "server-only";

import { z } from "zod";

import type { HeraldiaStyle } from "@/lib/schemas/input";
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
  created_at: z.iso.datetime({ offset: true }),
});

export type EmblemRecord = z.infer<typeof emblemRowSchema>;

function objectPath(id: string) {
  return `${id}.png`;
}

// Saving is best-effort: the emblem has already been generated and returned
// to the caller by the time this runs, so a persistence failure must not fail
// the request. It only means no share link is available for this emblem.
export async function saveEmblem(input: {
  surname: string;
  style: HeraldiaStyle;
  visualBrief: VisualBrief;
  model: string;
  imageBase64: string;
}): Promise<string | null> {
  try {
    const admin = createSupabaseAdmin();
    const { data: row, error: insertError } = await admin
      .from("heraldia_emblems")
      .insert({
        surname: input.surname,
        style: input.style,
        visual_brief: input.visualBrief,
        model: input.model,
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

export async function getEmblem(id: string): Promise<EmblemRecord | null> {
  if (!z.uuid().safeParse(id).success) return null;
  try {
    const { data, error } = await createSupabaseAdmin()
      .from("heraldia_emblems")
      .select("id, surname, style, visual_brief, model, created_at")
      .eq("id", id)
      .maybeSingle();
    if (error || !data) return null;
    const parsed = emblemRowSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.error("[emblem-store] read failed", error);
    return null;
  }
}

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
