import { beforeEach, describe, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));

const { acquireRateLimit, clientRateLimitKey, resetRateLimitsForTests } =
  await import("@/lib/security/rate-limit");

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
  resetRateLimitsForTests();
});

describe("rate limits", () => {
  test("uses a keyed anonymized client identifier", () => {
    const key = clientRateLimitKey(request, process.env.RATE_LIMIT_HASH_SECRET);
    expect(key).toHaveLength(64);
    expect(key).not.toContain("203.0.113.10");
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
});
