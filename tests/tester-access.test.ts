import { beforeEach, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";

mock.module("server-only", () => ({}));

const {
  createTesterAccessToken,
  requestHasTesterAccess,
  TESTER_ACCESS_COOKIE,
  TESTER_ACCESS_TTL_SECONDS,
  testerAccessTokenIsValid,
  testerSecretMatches,
} = await import("@/lib/security/tester-access");
const { POST, DELETE } = await import("@/app/api/tester-access/route");
const { resetRateLimitsForTests } = await import("@/lib/security/rate-limit");

const secret = "test-owner-secret-with-more-than-forty-eight-characters-123456";

function accessRequest(candidate: string, origin = "http://localhost") {
  return new Request("http://localhost/api/tester-access", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin,
      "sec-fetch-site": "same-origin",
      "x-forwarded-for": "203.0.113.90",
    },
    body: JSON.stringify({ secret: candidate }),
  });
}

beforeEach(() => {
  process.env.RATE_LIMIT_BACKEND = "memory";
  process.env.RATE_LIMIT_HASH_SECRET =
    "test-rate-secret-with-at-least-thirty-two-characters";
  process.env.TESTER_ACCESS_SECRET = secret;
  process.env.MAX_TESTER_ACCESS_REQUESTS_PER_DAY = "8";
  process.env.TESTER_ACCESS_COOLDOWN_SECONDS = "0";
  resetRateLimitsForTests();
});

describe("production tester access", () => {
  test("keeps enrollment attempts in an isolated durable database bucket", () => {
    const migration = readFileSync(
      new URL(
        "../supabase/migrations/20260810070417_protect_tester_access.sql",
        import.meta.url,
      ),
      "utf8",
    );
    expect(migration).toContain(
      "'research', 'image', 'publish', 'tester_access'",
    );
    expect(migration).toContain("from public, anon, authenticated");
    expect(migration).toContain("to service_role");
  });

  test("issues a bounded signed token without storing the secret", () => {
    const now = Date.now();
    const token = createTesterAccessToken(now);
    expect(token).not.toContain(secret);
    expect(testerSecretMatches(secret)).toBe(true);
    expect(testerSecretMatches(`${secret}-wrong`)).toBe(false);
    expect(testerAccessTokenIsValid(token, now)).toBe(true);
    expect(
      testerAccessTokenIsValid(
        token,
        now + (TESTER_ACCESS_TTL_SECONDS + 1) * 1000,
      ),
    ).toBe(false);
    expect(testerAccessTokenIsValid(`${token}x`, now)).toBe(false);
  });

  test("recognizes the signed token only from the protected cookie", () => {
    const token = createTesterAccessToken();
    const request = new Request("https://heraldia.example/api/research", {
      headers: { cookie: `${TESTER_ACCESS_COOKIE}=${token}` },
    });
    expect(requestHasTesterAccess(request)).toBe(true);
    expect(
      requestHasTesterAccess(
        new Request("https://heraldia.example/api/research", {
          headers: { cookie: `${TESTER_ACCESS_COOKIE}=${token}tampered` },
        }),
      ),
    ).toBe(false);
  });

  test("sets a secure host-only cookie after a valid same-origin request", async () => {
    const response = await POST(accessRequest(secret));
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(response.status).toBe(200);
    expect(cookie).toContain(`${TESTER_ACCESS_COOKIE}=`);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=strict");
    expect(cookie).toContain("Path=/");
    expect(cookie).not.toContain(secret);
  });

  test("rejects incorrect secrets and cross-origin enrollment", async () => {
    const incorrect = await POST(accessRequest(`${secret}-wrong`));
    expect(incorrect.status).toBe(401);
    expect(incorrect.headers.get("set-cookie")).toBeNull();

    resetRateLimitsForTests();
    const crossOrigin = await POST(
      accessRequest(secret, "https://evil.example"),
    );
    expect(crossOrigin.status).toBe(403);
    expect(crossOrigin.headers.get("set-cookie")).toBeNull();
  });

  test("revokes only the cookie on the current device", async () => {
    const response = await DELETE(
      new Request("http://localhost/api/tester-access", {
        method: "DELETE",
        headers: {
          origin: "http://localhost",
          "sec-fetch-site": "same-origin",
        },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});
