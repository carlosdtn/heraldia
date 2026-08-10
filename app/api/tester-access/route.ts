import { NextResponse } from "next/server";
import { z } from "zod";

import {
  acquireRateLimit,
  RateLimitError,
  RateLimitUnavailableError,
} from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-body";
import {
  createTesterAccessToken,
  TESTER_ACCESS_COOKIE,
  testerAccessCookieOptions,
  testerAccessIsConfigured,
  testerSecretMatches,
} from "@/lib/security/tester-access";

export const runtime = "nodejs";

const accessSchema = z.object({
  secret: z.string().min(1).max(512),
});

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  return (
    origin === new URL(request.url).origin &&
    fetchSite !== "cross-site" &&
    fetchSite !== "same-site"
  );
}

function noStoreJson(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export async function POST(request: Request) {
  if (!testerAccessIsConfigured()) {
    return noStoreJson({ code: "NOT_FOUND" }, 404);
  }
  if (!isSameOrigin(request)) {
    return noStoreJson({ code: "ACCESS_DENIED" }, 403);
  }

  let lease: Awaited<ReturnType<typeof acquireRateLimit>> | undefined;
  try {
    lease = await acquireRateLimit(request, "tester_access", "production");
    const input = accessSchema.parse(await readJsonBody(request, 1_024));
    if (!testerSecretMatches(input.secret)) {
      return noStoreJson(
        {
          code: "ACCESS_DENIED",
          message: "Tester access could not be enabled.",
        },
        401,
      );
    }

    const response = noStoreJson({ active: true }, 200);
    response.cookies.set({
      name: TESTER_ACCESS_COOKIE,
      value: createTesterAccessToken(),
      ...testerAccessCookieOptions,
    });
    return response;
  } catch (error) {
    if (error instanceof RateLimitError) {
      const response = noStoreJson(
        {
          code: "ACCESS_DENIED",
          message: "Tester access is temporarily locked.",
        },
        429,
      );
      response.headers.set("Retry-After", String(error.retryAfterSeconds));
      return response;
    }
    if (error instanceof RateLimitUnavailableError) {
      return noStoreJson(
        {
          code: "ACCESS_UNAVAILABLE",
          message: "Tester access is temporarily unavailable.",
        },
        503,
      );
    }
    return noStoreJson(
      {
        code: "ACCESS_DENIED",
        message: "Tester access could not be enabled.",
      },
      400,
    );
  } finally {
    await lease?.release();
  }
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) {
    return noStoreJson({ code: "ACCESS_DENIED" }, 403);
  }
  const response = noStoreJson({ active: false }, 200);
  response.cookies.set({
    name: TESTER_ACCESS_COOKIE,
    value: "",
    ...testerAccessCookieOptions,
    maxAge: 0,
  });
  return response;
}
