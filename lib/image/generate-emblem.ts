import "server-only";

import { getEnv } from "@/lib/config/env";
import { getOpenAIImageClient } from "@/lib/image/openai";
import { isValidPngBase64 } from "@/lib/image/validate-png";
import type { HeraldiaStyle } from "@/lib/schemas/input";
import type { VisualBrief } from "@/lib/schemas/visual-brief";
import { buildImagePrompt } from "@/lib/visual/build-image-prompt";

const FIXTURE_PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

export async function generateEmblem(
  visualBrief: VisualBrief,
  style: HeraldiaStyle,
  variationInstruction?: string | null,
) {
  const env = getEnv();
  if (env.HERALDIA_USE_FIXTURES === "true") return FIXTURE_PNG;
  const prompt = buildImagePrompt(visualBrief, style, variationInstruction);
  const background =
    env.OPENAI_IMAGE_MODEL === "gpt-image-2" ? "opaque" : "transparent";
  const result = await getOpenAIImageClient().images.generate({
    background,
    model: env.OPENAI_IMAGE_MODEL,
    prompt,
    size: "1024x1024",
    quality: env.OPENAI_IMAGE_QUALITY,
    output_format: "png",
    n: 1,
  });
  const imageBase64 = result.data?.[0]?.b64_json;
  if (!imageBase64 || !isValidPngBase64(imageBase64))
    throw new Error("INVALID_IMAGE_RESPONSE");
  return imageBase64;
}
