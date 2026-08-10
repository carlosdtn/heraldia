import { NextResponse } from "next/server";
import { researchSurname } from "@/lib/research/research-surname";
import { registerSurnamePage } from "@/lib/research/surname-pages";
import type { ResearchItem, SafeError } from "@/lib/schemas/generation";
import { heraldiaInputSchema } from "@/lib/schemas/input";
import {
  acquireRateLimit,
  RateLimitError,
  RateLimitUnavailableError,
} from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-body";
import { buildVisualBrief } from "@/lib/visual/build-visual-brief";

export const runtime = "nodejs";
export const maxDuration = 120;

const DISCLAIMER =
  "These are original artistic emblems inspired by the documented or probable historical, linguistic, and geographic context of a surname. They do not establish ancestry, nobility, ownership, or heraldic rights.";

function safeError(error: unknown, surname: string): SafeError {
  // The client only ever sees an opaque code, so this is the only place the
  // underlying provider/validation failure is recoverable. AI SDK errors nest
  // the actual reason (schema issues, provider payload) under `cause`, which
  // console.error alone will not expand.
  console.error(`[research] failed surname=${surname}`, error);
  const cause = error instanceof Error ? error.cause : undefined;
  if (cause) console.error(`[research] cause surname=${surname}`, cause);
  const message = error instanceof Error ? error.message : "";
  if (message === "MISSING_RESEARCH_API_KEY") {
    return {
      code: "CONFIGURATION_ERROR",
      message: "Research is not configured.",
      retryable: false,
    };
  }
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return {
      code: "RESEARCH_TIMEOUT",
      message: "Research took too long.",
      retryable: true,
    };
  }
  return {
    code: "RESEARCH_FAILED",
    message: "Research could not be completed.",
    retryable: true,
  };
}

export async function POST(request: Request) {
  let lease: Awaited<ReturnType<typeof acquireRateLimit>> | undefined;
  try {
    const input = heraldiaInputSchema.parse(await readJsonBody(request));
    lease = await acquireRateLimit(request, "research");
    let result: ResearchItem;
    try {
      const research = await researchSurname(
        input.surname,
        input.familyContext,
      );
      const visualBrief = await buildVisualBrief(research, input.style);
      const slug = await registerSurnamePage(
        research.normalizedSurname,
        research.surname,
      );
      result = {
        status: "fulfilled",
        surname: input.surname,
        slug,
        research,
        visualBrief,
      };
    } catch (error) {
      result = {
        status: "rejected",
        surname: input.surname,
        error: safeError(error, input.surname),
      };
    }
    return NextResponse.json(
      { results: [result], disclaimer: DISCLAIMER },
      {
        headers: {
          "X-RateLimit-Limit": String(lease.limit),
          "X-RateLimit-Remaining": String(lease.remaining),
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) {
      return NextResponse.json(
        {
          code: "RATE_LIMIT_UNAVAILABLE",
          message: "Research is temporarily unavailable.",
          retryable: true,
        },
        { status: 503 },
      );
    }
    if (error instanceof RateLimitError) {
      return NextResponse.json(
        {
          code: error.code,
          message: "Research request limit reached.",
          retryable: true,
        },
        {
          status: 429,
          headers: { "Retry-After": String(error.retryAfterSeconds) },
        },
      );
    }
    const message = error instanceof Error ? error.message : "";
    const status = message === "REQUEST_TOO_LARGE" ? 413 : 400;
    return NextResponse.json(
      {
        code: "INVALID_REQUEST",
        message: "The research request is invalid.",
        retryable: false,
      },
      { status },
    );
  } finally {
    await lease?.release();
  }
}
