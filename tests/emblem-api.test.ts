import { beforeEach, describe, expect, mock, test } from "bun:test";

import { testPng, testVisualBrief } from "@/tests/helpers/visual-brief";

mock.module("server-only", () => ({}));

let canonicalFound = false;
let persistenceSucceeds = true;
let generationFails = false;
let generationCalls = 0;
let canonicalSaveCalls = 0;
let publishCalls = 0;
let canonicalLocale: string | null = null;
let publishedLocale: string | null = null;

mock.module("@/lib/image/generate-emblem", () => ({
  generateEmblem: async () => {
    generationCalls += 1;
    if (generationFails) throw new Error("PROVIDER_FAILED");
    return testPng;
  },
}));

mock.module("@/lib/storage/emblem-store", () => ({
  findCanonicalEmblem: async () =>
    canonicalFound
      ? {
          id: "11111111-1111-4111-8111-111111111111",
          surname: "CASTAÑEDA",
          style: "traditional-heraldic",
          visual_brief: testVisualBrief,
          model: "fixture",
          emblem_kind: "canonical",
          content_locale: "en",
          shareable_at: null,
          created_at: "2026-08-10T00:00:00.000Z",
        }
      : null,
  getEmblemImageBytes: async () =>
    canonicalFound ? new Uint8Array(Buffer.from(testPng, "base64")) : null,
  saveCanonicalEmblem: async (input: { locale: string }) => {
    canonicalSaveCalls += 1;
    canonicalLocale = input.locale;
    return persistenceSucceeds ? "22222222-2222-4222-8222-222222222222" : null;
  },
  publishEmblem: async (input: { locale: string }) => {
    publishCalls += 1;
    publishedLocale = input.locale;
    return persistenceSucceeds ? "33333333-3333-4333-8333-333333333333" : null;
  },
}));

const { resetRateLimitsForTests } = await import("@/lib/security/rate-limit");
const { POST: generatePost } = await import("@/app/api/generate-emblem/route");
const { POST: publishPost } = await import("@/app/api/publish-emblem/route");

function generateRequest(body: unknown) {
  return new Request("http://localhost/api/generate-emblem", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function publishRequest(imageBase64 = testPng) {
  return new Request("http://localhost/api/publish-emblem", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      surname: "Castañeda",
      locale: "es",
      imageBase64,
      mimeType: "image/png",
      model: "fixture",
      visualBrief: testVisualBrief,
      style: "traditional-heraldic",
    }),
  });
}

beforeEach(() => {
  process.env.OPENAI_IMAGE_MODEL = "gpt-image-1-mini";
  process.env.RATE_LIMIT_BACKEND = "memory";
  process.env.MAX_IMAGE_REQUESTS_PER_DAY = "10";
  process.env.MAX_PUBLISH_REQUESTS_PER_DAY = "10";
  process.env.IMAGE_REQUEST_COOLDOWN_SECONDS = "0";
  process.env.PUBLISH_REQUEST_COOLDOWN_SECONDS = "0";
  process.env.MAX_CONCURRENT_IMAGE_REQUESTS = "1";
  process.env.RATE_LIMIT_LEASE_TIMEOUT_SECONDS = "180";
  canonicalFound = false;
  persistenceSucceeds = true;
  generationFails = false;
  generationCalls = 0;
  canonicalSaveCalls = 0;
  publishCalls = 0;
  canonicalLocale = null;
  publishedLocale = null;
  resetRateLimitsForTests();
});

describe("emblem generation API", () => {
  test("returns a canonical cache hit without consuming a limit or calling the provider", async () => {
    canonicalFound = true;
    const response = await generatePost(
      generateRequest({
        visualBrief: testVisualBrief,
        style: "traditional-heraldic",
        locale: "es",
      }),
    );

    expect(response.status).toBe(200);
    expect(generationCalls).toBe(0);
    expect(response.headers.get("x-ratelimit-limit")).toBeNull();
    const body = await response.json();
    expect(body.id).toBeNull();
    expect(body.surname).toBe(testVisualBrief.surname);
    expect(body.locale).toBe("es");
    expect(body.visualBrief).toEqual(testVisualBrief);
  });

  test("generates and returns an image even when Supabase persistence fails", async () => {
    persistenceSucceeds = false;
    const response = await generatePost(
      generateRequest({
        visualBrief: testVisualBrief,
        style: "traditional-heraldic",
      }),
    );

    expect(response.status).toBe(200);
    expect(generationCalls).toBe(1);
    expect(canonicalSaveCalls).toBe(1);
    expect(canonicalLocale).toBe("en");
    expect((await response.json()).imageBase64).toBe(testPng);
  });

  test("maps provider failures to a safe 502 response", async () => {
    generationFails = true;
    const response = await generatePost(
      generateRequest({
        visualBrief: testVisualBrief,
        style: "traditional-heraldic",
      }),
    );

    expect(response.status).toBe(502);
    expect((await response.json()).code).toBe("IMAGE_GENERATION_FAILED");
  });

  test("returns Retry-After for cooldown limits", async () => {
    process.env.IMAGE_REQUEST_COOLDOWN_SECONDS = "42";
    const first = await generatePost(
      generateRequest({
        visualBrief: testVisualBrief,
        style: "traditional-heraldic",
      }),
    );
    const response = await generatePost(
      generateRequest({
        visualBrief: testVisualBrief,
        style: "traditional-heraldic",
      }),
    );

    expect(first.status).toBe(200);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect((await response.json()).code).toBe("COOLDOWN");
  });

  test("rejects invalid request bodies", async () => {
    const response = await generatePost(generateRequest({ surname: "Test" }));
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("INVALID_REQUEST");
  });
});

describe("emblem publish API", () => {
  test("publishes only after the explicit endpoint is called", async () => {
    const response = await publishPost(publishRequest());
    expect(response.status).toBe(200);
    expect(publishCalls).toBe(1);
    expect(publishedLocale).toBe("es");
    expect((await response.json()).id).toBe(
      "33333333-3333-4333-8333-333333333333",
    );
  });

  test("rejects non-PNG payloads before persistence", async () => {
    const response = await publishPost(publishRequest("x".repeat(80)));
    expect(response.status).toBe(400);
    expect(publishCalls).toBe(0);
    expect((await response.json()).code).toBe("INVALID_IMAGE");
  });

  test("fails safely when Supabase cannot persist the public copy", async () => {
    persistenceSucceeds = false;
    const response = await publishPost(publishRequest());
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("PUBLISH_FAILED");
  });
});
