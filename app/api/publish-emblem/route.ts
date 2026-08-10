import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { isValidPngBase64 } from "@/lib/image/validate-png";
import { publishEmblemRequestSchema } from "@/lib/schemas/generation";
import {
  acquireRateLimit,
  RateLimitError,
  RateLimitUnavailableError,
} from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-body";
import { publishEmblem } from "@/lib/storage/emblem-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let lease: Awaited<ReturnType<typeof acquireRateLimit>> | undefined;
  try {
    const input = publishEmblemRequestSchema.parse(
      await readJsonBody(request, 7_500_000),
    );
    const bytes = Buffer.from(input.imageBase64, "base64");
    if (bytes.byteLength > 5_242_880 || !isValidPngBase64(input.imageBase64)) {
      return NextResponse.json(
        {
          code: "INVALID_IMAGE",
          message: "The emblem image is invalid.",
          retryable: false,
        },
        { status: 400 },
      );
    }

    lease = await acquireRateLimit(request, "publish");
    const id = await publishEmblem({
      surname: input.surname,
      style: input.style,
      visualBrief: input.visualBrief,
      model: input.model,
      imageBase64: input.imageBase64,
      locale: input.locale,
    });
    if (!id) throw new Error("PUBLISH_FAILED");

    return NextResponse.json(
      { id },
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
          message: "Sharing is temporarily unavailable.",
          retryable: true,
        },
        { status: 503 },
      );
    }
    if (error instanceof RateLimitError) {
      const messages = {
        DAILY_LIMIT: "Your daily share limit has been reached.",
        COOLDOWN: "Please wait before creating another share link.",
        CONCURRENT_LIMIT: "A share link is already being created.",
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
    const invalid =
      error instanceof ZodError ||
      ["REQUEST_TOO_LARGE", "INVALID_JSON"].includes(message);
    return NextResponse.json(
      {
        code: invalid ? "INVALID_REQUEST" : "PUBLISH_FAILED",
        message: invalid
          ? "The share request is invalid."
          : "The share link could not be created.",
        retryable: !invalid,
      },
      { status: invalid ? 400 : 503 },
    );
  } finally {
    await lease?.release();
  }
}
