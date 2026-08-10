import "server-only";

import { z } from "zod";

const optionalString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(1).optional(),
);
const optionalUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.url().optional(),
);
const optionalTesterSecret = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(48).max(512).optional(),
);

// gpt-image-1 and gpt-image-1-mini are scheduled for API removal on
// 2026-12-01; gpt-image-1.5 and gpt-image-2 are the successors. Keeping the
// model in env means the migration is a redeploy, not a code change.
export const IMAGE_MODELS = [
  "gpt-image-1-mini",
  "gpt-image-1",
  "gpt-image-1.5",
  "gpt-image-2",
] as const;

const envSchema = z.object({
  OPENAI_API_KEY: optionalString,
  // Enumerated rather than a free string: this is the dominant cost driver, so
  // a typo must fail startup instead of silently billing a pricier model.
  OPENAI_IMAGE_MODEL: z.enum(IMAGE_MODELS).default("gpt-image-1-mini"),
  OPENAI_IMAGE_QUALITY: z.enum(["low", "medium", "high"]).default("low"),
  // Extend alongside the adapter map in lib/ai/research-provider.ts.
  RESEARCH_PROVIDER: z.enum(["openai"]).default("openai"),
  RESEARCH_MODEL: z.string().min(1).default("gpt-5-mini"),
  RESEARCH_API_KEY: optionalString,
  SUPABASE_URL: optionalUrl,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  RATE_LIMIT_HASH_SECRET: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(32).optional(),
  ),
  RATE_LIMIT_BACKEND: z.enum(["supabase", "memory"]).default("supabase"),
  TESTER_ACCESS_SECRET: optionalTesterSecret,
  MAX_TESTER_ACCESS_REQUESTS_PER_DAY: z.coerce
    .number()
    .int()
    .positive()
    .default(8),
  TESTER_ACCESS_COOLDOWN_SECONDS: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(5),
  RESEARCH_CACHE_ENABLED: z.enum(["true", "false"]).default("true"),
  // Findings are historical and stable, but sources rot and every source
  // carries a retrievedAt the user can see, so entries should not age forever.
  RESEARCH_CACHE_TTL_DAYS: z.coerce.number().int().positive().default(30),
  MAX_RESEARCH_REQUESTS_PER_DAY: z.coerce.number().int().positive().default(10),
  MAX_IMAGE_REQUESTS_PER_DAY: z.coerce.number().int().positive().default(5),
  MAX_PUBLISH_REQUESTS_PER_DAY: z.coerce.number().int().positive().default(10),
  IMAGE_REQUEST_COOLDOWN_SECONDS: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(300),
  RESEARCH_REQUEST_COOLDOWN_SECONDS: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(30),
  PUBLISH_REQUEST_COOLDOWN_SECONDS: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(5),
  // Must stay at 1 for the cooldown to be airtight: the cooldown is only
  // evaluated when no lease is active, so allowing N concurrent leases lets N
  // requests through before the first cooldown window ever starts.
  MAX_CONCURRENT_IMAGE_REQUESTS: z.coerce.number().int().positive().default(1),
  RATE_LIMIT_LEASE_TIMEOUT_SECONDS: z.coerce
    .number()
    .int()
    .min(30)
    .default(180),
  HERALDIA_USE_FIXTURES: z.enum(["true", "false"]).default("false"),
});

export function getEnv() {
  return envSchema.parse(process.env);
}

export function getSupabaseRateLimitConfig() {
  const env = getEnv();
  if (
    !env.SUPABASE_URL ||
    !env.SUPABASE_SERVICE_ROLE_KEY ||
    !env.RATE_LIMIT_HASH_SECRET
  ) {
    throw new Error("MISSING_SUPABASE_RATE_LIMIT_CONFIG");
  }
  return {
    url: env.SUPABASE_URL,
    serverKey: env.SUPABASE_SERVICE_ROLE_KEY,
    hashSecret: env.RATE_LIMIT_HASH_SECRET,
  };
}

export function getResearchKey() {
  const env = getEnv();
  const key = env.RESEARCH_API_KEY ?? env.OPENAI_API_KEY;
  if (!key) throw new Error("MISSING_RESEARCH_API_KEY");
  return key;
}

export function getImageKey() {
  const key = getEnv().OPENAI_API_KEY;
  if (!key) throw new Error("MISSING_OPENAI_API_KEY");
  return key;
}
