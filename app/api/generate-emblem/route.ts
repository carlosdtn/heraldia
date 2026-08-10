import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { getEnv } from "@/lib/config/env";
import { generateEmblem } from "@/lib/image/generate-emblem";
import { generateEmblemRequestSchema } from "@/lib/schemas/generation";
import { normalizeSurnameForSearch } from "@/lib/schemas/input";
import {
  acquireRateLimit,
  RateLimitError,
  RateLimitUnavailableError,
} from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-body";
import {
  findCanonicalEmblem,
  getEmblemImageBytes,
  saveCanonicalEmblem,
} from "@/lib/storage/emblem-store";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  let lease: Awaited<ReturnType<typeof acquireRateLimit>> | undefined;
  try {
    const input = generateEmblemRequestSchema.parse(
      await readJsonBody(request),
    );

    // Checked before any rate limit is acquired: a cache hit costs nothing
    // and shouldn't consume the requester's daily quota or trigger the
    // cooldown. "Create another version" sets regenerate to skip this and
    // always produce a fresh image.
    if (!input.regenerate) {
      const normalizedSurname = normalizeSurnameForSearch(
        input.visualBrief.surname,
      );
      const canonical = await findCanonicalEmblem(
        normalizedSurname,
        input.style,
      );
      if (canonical) {
        const bytes = await getEmblemImageBytes(canonical.id);
        if (bytes) {
          return NextResponse.json(
            {
              // The image is canonical, but response metadata belongs to this
              // caller. Preserve their spelling and generated-content locale.
              surname: input.visualBrief.surname,
              locale: input.locale,
              imageBase64: Buffer.from(bytes).toString("base64"),
              mimeType: "image/png",
              model: canonical.model,
              visualBrief: input.visualBrief,
              id: null,
            },
            { headers: { "Cache-Control": "no-store" } },
          );
        }
      }
    }

    lease = await acquireRateLimit(request, "image");
    const imageBase64 = await generateEmblem(
      input.visualBrief,
      input.style,
      input.variationInstruction,
    );
    const model = getEnv().OPENAI_IMAGE_MODEL;
    if (!input.regenerate) {
      await saveCanonicalEmblem({
        surname: input.visualBrief.surname,
        style: input.style,
        visualBrief: input.visualBrief,
        model,
        imageBase64,
        locale: input.locale,
      });
    }
    return NextResponse.json(
      {
        surname: input.visualBrief.surname,
        locale: input.locale,
        imageBase64,
        mimeType: "image/png",
        model,
        visualBrief: input.visualBrief,
        id: null,
      },
      {
        headers: {
          "Cache-Control": "no-store",
          "X-RateLimit-Limit": String(lease.limit),
          "X-RateLimit-Remaining": String(lease.remaining),
        },
      },
    );
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) {
      return NextResponse.json(
        {
          code: "RATE_LIMIT_UNAVAILABLE",
          message: "Image generation is temporarily unavailable.",
          retryable: true,
        },
        { status: 503 },
      );
    }
    if (error instanceof RateLimitError) {
      const messages = {
        DAILY_LIMIT: "Your daily image generation limit has been reached.",
        COOLDOWN: "Please wait before generating another image.",
        CONCURRENT_LIMIT:
          "An image is already being generated for this connection.",
      };
      return NextResponse.json(
        {
          code: error.code,
          message: messages[error.code],
          retryable: error.code !== "DAILY_LIMIT",
        },
        {
          status: 429,
          headers: { "Retry-After": String(error.retryAfterSeconds) },
        },
      );
    }
    const message = error instanceof Error ? error.message : "";
    if (message === "MISSING_OPENAI_API_KEY") {
      return NextResponse.json(
        {
          code: "CONFIGURATION_ERROR",
          message: "Image generation is not configured.",
          retryable: false,
        },
        { status: 503 },
      );
    }
    const status =
      error instanceof ZodError ||
      ["REQUEST_TOO_LARGE", "INVALID_JSON"].includes(message)
        ? 400
        : 502;
    return NextResponse.json(
      {
        code: status === 400 ? "INVALID_REQUEST" : "IMAGE_GENERATION_FAILED",
        message:
          status === 400
            ? "The image request is invalid."
            : "The emblem could not be generated.",
        retryable: status !== 400,
      },
      { status },
    );
  } finally {
    await lease?.release();
  }
}
