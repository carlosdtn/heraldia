import "server-only";

import { createHash, createHmac } from "node:crypto";

import { getEnv, getSupabaseRateLimitConfig } from "@/lib/config/env";
import { requestHasTesterAccess } from "@/lib/security/tester-access";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export type LimitKind = "research" | "image" | "publish" | "tester_access";
type LimitReason = "DAILY_LIMIT" | "COOLDOWN" | "CONCURRENT_LIMIT";
type Bucket = {
  day: string;
  count: number;
  lastStartedAt: number;
  active: number;
};

export type RateLimitLease = {
  limit: number;
  remaining: number;
  release: () => Promise<void>;
};

const globalStore = globalThis as typeof globalThis & {
  heraldiaRateLimits?: Map<string, Bucket>;
};
const buckets = globalStore.heraldiaRateLimits ?? new Map<string, Bucket>();
globalStore.heraldiaRateLimits = buckets;

const POSTGRES_MAX_INTEGER = 2_147_483_647;

export class RateLimitError extends Error {
  constructor(
    readonly code: LimitReason,
    readonly retryAfterSeconds: number,
  ) {
    super(code);
  }
}

type UnavailableReason =
  | "MISSING_CONFIG"
  | "RPC_THREW"
  | "RPC_ERROR"
  | "RPC_EMPTY_RESULT"
  | "UNKNOWN_DENIAL";

export class RateLimitUnavailableError extends Error {
  constructor(
    readonly reason: UnavailableReason,
    options?: { cause?: unknown },
  ) {
    super("RATE_LIMIT_UNAVAILABLE", options);
  }
}

function unavailable(
  kind: LimitKind,
  reason: UnavailableReason,
  cause?: unknown,
) {
  // The route deliberately returns an opaque 503, so this is the only place the
  // real cause is recoverable. Never log clientKey — it identifies the caller.
  console.error(
    `[rate-limit] unavailable kind=${kind} reason=${reason}`,
    cause,
  );
  return new RateLimitUnavailableError(reason, { cause });
}

function dayKey() {
  return new Date().toISOString().slice(0, 10);
}

function clientAddress(request: Request) {
  const vercelForwarded = request.headers
    .get("x-vercel-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  return (
    vercelForwarded ||
    forwarded ||
    request.headers.get("x-real-ip") ||
    "local-development"
  );
}

export function clientRateLimitKey(request: Request, secret?: string) {
  const address = clientAddress(request);
  return secret
    ? createHmac("sha256", secret).update(address).digest("hex")
    : createHash("sha256").update(address).digest("hex");
}

function dailyLimit(kind: LimitKind) {
  const env = getEnv();
  if (kind === "image") return env.MAX_IMAGE_REQUESTS_PER_DAY;
  if (kind === "publish") return env.MAX_PUBLISH_REQUESTS_PER_DAY;
  if (kind === "tester_access") return env.MAX_TESTER_ACCESS_REQUESTS_PER_DAY;
  return env.MAX_RESEARCH_REQUESTS_PER_DAY;
}

function cooldownSeconds(kind: LimitKind) {
  const env = getEnv();
  if (kind === "image") return env.IMAGE_REQUEST_COOLDOWN_SECONDS;
  if (kind === "publish") return env.PUBLISH_REQUEST_COOLDOWN_SECONDS;
  if (kind === "tester_access") return env.TESTER_ACCESS_COOLDOWN_SECONDS;
  return env.RESEARCH_REQUEST_COOLDOWN_SECONDS;
}

function maxConcurrent(kind: LimitKind) {
  return kind === "image" ? getEnv().MAX_CONCURRENT_IMAGE_REQUESTS : 1;
}

function acquireMemoryRateLimit(
  request: Request,
  kind: LimitKind,
  unlimited = false,
  ownerTester = false,
): RateLimitLease {
  const env = getEnv();
  const clientKey = ownerTester
    ? "heraldia-owner-tester"
    : clientRateLimitKey(request, env.RATE_LIMIT_HASH_SECRET);
  const key = `${kind}:${clientKey}`;
  const now = Date.now();
  const day = dayKey();
  const bucket = buckets.get(key) ?? {
    day,
    count: 0,
    lastStartedAt: 0,
    active: 0,
  };
  if (bucket.day !== day)
    Object.assign(bucket, { day, count: 0, lastStartedAt: 0, active: 0 });
  if (
    bucket.active > 0 &&
    now - bucket.lastStartedAt >= env.RATE_LIMIT_LEASE_TIMEOUT_SECONDS * 1000
  ) {
    bucket.active = 0;
  }

  const limit = unlimited ? Number.MAX_SAFE_INTEGER : dailyLimit(kind);
  if (!unlimited && bucket.count >= limit) {
    const tomorrow = new Date(`${day}T00:00:00.000Z`).getTime() + 86_400_000;
    throw new RateLimitError(
      "DAILY_LIMIT",
      Math.max(1, Math.ceil((tomorrow - now) / 1000)),
    );
  }

  if (bucket.active >= maxConcurrent(kind)) {
    throw new RateLimitError("CONCURRENT_LIMIT", 10);
  }
  const cooldownMs = cooldownSeconds(kind) * 1000;
  const elapsed = now - bucket.lastStartedAt;
  if (
    !unlimited &&
    bucket.active === 0 &&
    bucket.lastStartedAt > 0 &&
    elapsed < cooldownMs
  ) {
    throw new RateLimitError(
      "COOLDOWN",
      Math.ceil((cooldownMs - elapsed) / 1000),
    );
  }

  bucket.count += 1;
  bucket.lastStartedAt = now;
  bucket.active += 1;
  buckets.set(key, bucket);

  return {
    limit,
    remaining: Math.max(0, limit - bucket.count),
    async release() {
      bucket.active = Math.max(0, bucket.active - 1);
    },
  };
}

async function acquireSupabaseRateLimit(
  request: Request,
  kind: LimitKind,
  ownerTester = false,
): Promise<RateLimitLease> {
  const env = getEnv();
  let config: ReturnType<typeof getSupabaseRateLimitConfig>;
  try {
    config = getSupabaseRateLimitConfig();
  } catch (error) {
    throw unavailable(kind, "MISSING_CONFIG", error);
  }

  const clientKey = ownerTester
    ? createHmac("sha256", config.hashSecret)
        .update("heraldia-owner-tester")
        .digest("hex")
    : clientRateLimitKey(request, config.hashSecret);
  const limit = ownerTester ? POSTGRES_MAX_INTEGER : dailyLimit(kind);
  const supabase = createSupabaseAdmin();
  let response: Awaited<
    ReturnType<typeof supabase.rpc<"acquire_heraldia_rate_limit">>
  >;
  try {
    response = await supabase.rpc("acquire_heraldia_rate_limit", {
      p_client_key: clientKey,
      p_limit_kind: kind,
      p_daily_limit: limit,
      p_cooldown_seconds: ownerTester ? 0 : cooldownSeconds(kind),
      p_max_concurrent: maxConcurrent(kind),
      p_lease_timeout_seconds: env.RATE_LIMIT_LEASE_TIMEOUT_SECONDS,
    });
  } catch (error) {
    throw unavailable(kind, "RPC_THREW", error);
  }
  const { data, error } = response;
  const result = data?.[0];
  if (error) throw unavailable(kind, "RPC_ERROR", error);
  if (!result) throw unavailable(kind, "RPC_EMPTY_RESULT");
  if (!result.allowed) {
    if (
      result.reason !== "DAILY_LIMIT" &&
      result.reason !== "COOLDOWN" &&
      result.reason !== "CONCURRENT_LIMIT"
    ) {
      throw unavailable(kind, "UNKNOWN_DENIAL", result.reason);
    }
    throw new RateLimitError(result.reason, result.retry_after_seconds);
  }

  return {
    limit,
    remaining: result.remaining,
    async release() {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const release = await supabase.rpc("release_heraldia_rate_limit", {
            p_client_key: clientKey,
            p_limit_kind: kind,
            p_window_date: result.window_date,
          });
          if (!release.error) return;
        } catch {}
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }
    },
  };
}

export async function acquireRateLimit(
  request: Request,
  kind: LimitKind,
  runtimeEnvironment = process.env.NODE_ENV,
): Promise<RateLimitLease> {
  // Local `next dev` should support unrestricted iteration without consuming
  // durable production counters. Concurrency stays enforced so an accidental
  // double click cannot start duplicate image generations and costs.
  if (runtimeEnvironment === "development") {
    return acquireMemoryRateLimit(request, kind, true);
  }
  const ownerTester =
    kind !== "tester_access" && requestHasTesterAccess(request);
  return getEnv().RATE_LIMIT_BACKEND === "memory"
    ? acquireMemoryRateLimit(request, kind, ownerTester, ownerTester)
    : acquireSupabaseRateLimit(request, kind, ownerTester);
}

export function resetRateLimitsForTests() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("RATE_LIMIT_RESET_NOT_ALLOWED");
  }
  buckets.clear();
}
