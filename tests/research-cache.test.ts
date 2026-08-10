import { beforeEach, describe, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));

type RpcCall = { name: string; args: Record<string, unknown> };

const calls: RpcCall[] = [];
let readResult: unknown = null;

mock.module("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: () => ({
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      if (name === "read_heraldia_visual_brief_cache") {
        return {
          data: readResult
            ? [
                {
                  visual_brief: readResult,
                  research_model: "gpt-5-mini",
                  created_at: new Date().toISOString(),
                },
              ]
            : [],
          error: null,
        };
      }
      if (name === "read_heraldia_research_cache") {
        return {
          data: readResult
            ? [
                {
                  research: readResult,
                  research_model: "gpt-5-mini",
                  created_at: new Date().toISOString(),
                },
              ]
            : [],
          error: null,
        };
      }
      return { data: null, error: null };
    },
  }),
}));

const {
  readCachedResearch,
  writeCachedResearch,
  readCachedVisualBrief,
  writeCachedVisualBrief,
} = await import("@/lib/research/research-cache");
const { sampleResearch } = await import("@/lib/fixtures/sample-research");
const { buildVisualBrief } = await import("@/lib/visual/build-visual-brief");

const familyContext = {
  countryOrRegion: "Peru",
  provinceOrDepartment: "Junin",
  locality: "Tarma",
  approximatePeriod: "1800s",
};

beforeEach(() => {
  calls.length = 0;
  readResult = null;
  // buildVisualBrief is only used here to produce a schema-valid brief to
  // store; fixtures keep that off the network.
  process.env.HERALDIA_USE_FIXTURES = "true";
  process.env.RESEARCH_CACHE_ENABLED = "true";
  process.env.RESEARCH_CACHE_TTL_DAYS = "30";
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test";
  process.env.RATE_LIMIT_HASH_SECRET =
    "test-secret-with-at-least-thirty-two-characters";
});

describe("research cache", () => {
  test("generates fixture prose in the requested language", () => {
    const english = sampleResearch("Salazar", familyContext, "en");
    const spanish = sampleResearch("Salazar", familyContext, "es");

    expect(english.researchSummary).toContain("Fixture research");
    expect(spanish.researchSummary).toContain("Investigación de prueba");
  });

  test("never writes user-declared family context to the shared tier", async () => {
    const research = sampleResearch("Salazar", familyContext);
    expect(research.familyBranch).not.toBeNull();

    await writeCachedResearch(research, "es");

    const write = calls.find(
      (call) => call.name === "write_heraldia_research_cache",
    );
    expect(write).toBeDefined();
    const stored = write?.args.p_research as { familyBranch: unknown };
    expect(stored.familyBranch).toBeNull();
    expect(JSON.stringify(stored)).not.toContain("Tarma");
  });

  test("keys the shared tier on normalized surname and language", async () => {
    await writeCachedResearch(sampleResearch("Salazar", familyContext), "es");

    const write = calls.find(
      (call) => call.name === "write_heraldia_research_cache",
    );
    expect(write?.args.p_normalized_surname).toBe("salazar");
    expect(write?.args.p_locale).toBe("es");
  });

  test("treats an entry that fails the current schema as a miss", async () => {
    readResult = { surname: "Salazar", unexpected: true };
    expect(await readCachedResearch("salazar", "en")).toBeNull();
  });

  test("returns a parseable entry", async () => {
    readResult = { ...sampleResearch("Salazar", familyContext) };
    const cached = await readCachedResearch("salazar", "en");
    expect(cached?.normalizedSurname).toBe("salazar");
  });

  test("does not touch the database when disabled", async () => {
    process.env.RESEARCH_CACHE_ENABLED = "false";
    expect(await readCachedResearch("salazar", "en")).toBeNull();
    await writeCachedResearch(sampleResearch("Salazar", familyContext), "en");
    expect(calls).toHaveLength(0);
  });
});

describe("visual brief cache", () => {
  test("keys on surname and style together", async () => {
    const research = sampleResearch("Salazar", familyContext);
    const brief = await buildVisualBrief(research, "iberian-medieval", "es");

    await writeCachedVisualBrief("salazar", "iberian-medieval", "es", brief);

    const write = calls.find(
      (call) => call.name === "write_heraldia_visual_brief_cache",
    );
    expect(write?.args.p_normalized_surname).toBe("salazar");
    expect(write?.args.p_style).toBe("iberian-medieval");
    expect(write?.args.p_locale).toBe("es");
  });

  test("treats an entry that fails the current schema as a miss", async () => {
    readResult = { surname: "Salazar", emblemType: "not-a-real-type" };
    expect(
      await readCachedVisualBrief("salazar", "iberian-medieval", "en"),
    ).toBeNull();
  });

  test("does not touch the database when disabled", async () => {
    process.env.RESEARCH_CACHE_ENABLED = "false";
    expect(
      await readCachedVisualBrief("salazar", "iberian-medieval", "en"),
    ).toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("migration keeps language caches separate and legacy calls compatible", async () => {
    const migration = await Bun.file(
      new URL(
        "../supabase/migrations/20260810051824_localize_research_cache.sql",
        import.meta.url,
      ),
    ).text();

    expect(migration).toContain("primary key (normalized_surname, locale)");
    expect(migration).toContain(
      "primary key (normalized_surname, style, locale)",
    );
    expect(migration).toContain(
      "returns table (slug text, locale text, updated_at timestamptz)",
    );
    expect(migration).toContain("Legacy calls use");
    expect(migration).toContain(
      "revoke execute on function public.read_heraldia_research_cache(text, text)",
    );
  });
});
