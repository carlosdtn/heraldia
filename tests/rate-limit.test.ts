import { beforeEach, describe, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));

const { acquireRateLimit, clientRateLimitKey, resetRateLimitsForTests } =
  await import("@/lib/security/rate-limit");
const { createTesterAccessToken, TESTER_ACCESS_COOKIE } = await import(
  "@/lib/security/tester-access"
);

const request = new Request("http://localhost/api/test", {
  headers: { "x-forwarded-for": "203.0.113.10" },
});

beforeEach(() => {
  process.env.RATE_LIMIT_BACKEND = "memory";
  process.env.RATE_LIMIT_HASH_SECRET =
    "test-secret-with-at-least-thirty-two-characters";
  process.env.MAX_RESEARCH_REQUESTS_PER_DAY = "2";
  process.env.MAX_IMAGE_REQUESTS_PER_DAY = "4";
  process.env.IMAGE_REQUEST_COOLDOWN_SECONDS = "20";
  process.env.RESEARCH_REQUEST_COOLDOWN_SECONDS = "0";
  process.env.MAX_CONCURRENT_IMAGE_REQUESTS = "2";
  process.env.TESTER_ACCESS_SECRET =
    "test-owner-secret-with-more-than-forty-eight-characters-123456";
  resetRateLimitsForTests();
});

describe("rate limits", () => {
  test("uses a keyed anonymized client identifier", () => {
    const key = clientRateLimitKey(request, process.env.RATE_LIMIT_HASH_SECRET);
    expect(key).toHaveLength(64);
    expect(key).not.toContain("203.0.113.10");
  });

  test("prefers Vercel's anti-spoofing forwarded address", () => {
    const key = clientRateLimitKey(
      new Request("http://localhost/api/test", {
        headers: {
          "x-forwarded-for": "198.51.100.10",
          "x-vercel-forwarded-for": "203.0.113.55",
        },
      }),
      process.env.RATE_LIMIT_HASH_SECRET,
    );
    const expected = clientRateLimitKey(
      new Request("http://localhost/api/test", {
        headers: { "x-forwarded-for": "203.0.113.55" },
      }),
      process.env.RATE_LIMIT_HASH_SECRET,
    );
    expect(key).toBe(expected);
  });

  test("enforces the daily research limit", async () => {
    const first = await acquireRateLimit(request, "research");
    await first.release();
    const second = await acquireRateLimit(request, "research");
    await second.release();

    await expect(acquireRateLimit(request, "research")).rejects.toMatchObject({
      code: "DAILY_LIMIT",
    });
  });

  test("allows the initial image pair but blocks extra concurrency and cooldown bypass", async () => {
    const first = await acquireRateLimit(request, "image");
    const second = await acquireRateLimit(request, "image");

    await expect(acquireRateLimit(request, "image")).rejects.toMatchObject({
      code: "CONCURRENT_LIMIT",
    });

    await first.release();
    await second.release();

    await expect(acquireRateLimit(request, "image")).rejects.toMatchObject({
      code: "COOLDOWN",
    });
  });

  test("a single concurrent slot makes the cooldown unbypassable", async () => {
    process.env.MAX_CONCURRENT_IMAGE_REQUESTS = "1";
    process.env.IMAGE_REQUEST_COOLDOWN_SECONDS = "300";

    const first = await acquireRateLimit(request, "image");
    await first.release();

    const denied = await acquireRateLimit(request, "image").catch(
      (error: unknown) => error,
    );
    expect(denied).toMatchObject({ code: "COOLDOWN" });
    expect((denied as { retryAfterSeconds: number }).retryAfterSeconds).toBe(
      300,
    );
  });

  test("applies the cooldown to research as well", async () => {
    process.env.RESEARCH_REQUEST_COOLDOWN_SECONDS = "60";

    const first = await acquireRateLimit(request, "research");
    await first.release();

    await expect(acquireRateLimit(request, "research")).rejects.toMatchObject({
      code: "COOLDOWN",
    });
  });

  test("removes daily limits and cooldowns in local development only", async () => {
    process.env.MAX_RESEARCH_REQUESTS_PER_DAY = "1";
    process.env.IMAGE_REQUEST_COOLDOWN_SECONDS = "3600";
    process.env.MAX_CONCURRENT_IMAGE_REQUESTS = "1";

    const firstResearch = await acquireRateLimit(
      request,
      "research",
      "development",
    );
    await firstResearch.release();
    const secondResearch = await acquireRateLimit(
      request,
      "research",
      "development",
    );
    await secondResearch.release();

    const firstImage = await acquireRateLimit(request, "image", "development");
    await expect(
      acquireRateLimit(request, "image", "development"),
    ).rejects.toMatchObject({
      code: "CONCURRENT_LIMIT",
    });
    await firstImage.release();

    const imageWithoutCooldown = await acquireRateLimit(
      request,
      "image",
      "development",
    );
    await imageWithoutCooldown.release();
  });

  test("lets a signed owner device skip quotas but never image concurrency", async () => {
    process.env.MAX_RESEARCH_REQUESTS_PER_DAY = "1";
    process.env.IMAGE_REQUEST_COOLDOWN_SECONDS = "3600";
    process.env.MAX_CONCURRENT_IMAGE_REQUESTS = "1";
    const token = createTesterAccessToken();
    const ownerRequest = new Request("http://localhost/api/test", {
      headers: {
        cookie: `${TESTER_ACCESS_COOKIE}=${token}`,
        "x-forwarded-for": "203.0.113.77",
      },
    });

    const firstResearch = await acquireRateLimit(ownerRequest, "research");
    await firstResearch.release();
    const secondResearch = await acquireRateLimit(ownerRequest, "research");
    await secondResearch.release();

    const firstImage = await acquireRateLimit(ownerRequest, "image");
    await expect(acquireRateLimit(ownerRequest, "image")).rejects.toMatchObject(
      { code: "CONCURRENT_LIMIT" },
    );
    await firstImage.release();

    const imageWithoutCooldown = await acquireRateLimit(ownerRequest, "image");
    await imageWithoutCooldown.release();
  });

  test("does not accept a tampered owner cookie", async () => {
    process.env.MAX_RESEARCH_REQUESTS_PER_DAY = "1";
    const invalidRequest = new Request("http://localhost/api/test", {
      headers: {
        cookie: `${TESTER_ACCESS_COOKIE}=v1.0000000000.invalid.invalid`,
        "x-forwarded-for": "203.0.113.88",
      },
    });

    const first = await acquireRateLimit(invalidRequest, "research");
    await first.release();
    await expect(
      acquireRateLimit(invalidRequest, "research"),
    ).rejects.toMatchObject({ code: "DAILY_LIMIT" });
  });

  test("never lets an existing owner cookie bypass enrollment protection", async () => {
    process.env.MAX_TESTER_ACCESS_REQUESTS_PER_DAY = "1";
    const ownerRequest = new Request("http://localhost/api/tester-access", {
      headers: {
        cookie: `${TESTER_ACCESS_COOKIE}=${createTesterAccessToken()}`,
        "x-forwarded-for": "203.0.113.99",
      },
    });
    const first = await acquireRateLimit(ownerRequest, "tester_access");
    await first.release();
    await expect(
      acquireRateLimit(ownerRequest, "tester_access"),
    ).rejects.toMatchObject({ code: "DAILY_LIMIT" });
  });
});
