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
  test("never writes user-declared family context to the shared tier", async () => {
    const research = sampleResearch("Salazar", familyContext);
    expect(research.familyBranch).not.toBeNull();

    await writeCachedResearch(research);

    const write = calls.find(
      (call) => call.name === "write_heraldia_research_cache",
    );
    expect(write).toBeDefined();
    const stored = write?.args.p_research as { familyBranch: unknown };
    expect(stored.familyBranch).toBeNull();
    expect(JSON.stringify(stored)).not.toContain("Tarma");
  });

  test("keys the shared tier on the normalized surname alone", async () => {
    await writeCachedResearch(sampleResearch("Salazar", familyContext));

    const write = calls.find(
      (call) => call.name === "write_heraldia_research_cache",
    );
    expect(write?.args.p_normalized_surname).toBe("salazar");
  });

  test("treats an entry that fails the current schema as a miss", async () => {
    readResult = { surname: "Salazar", unexpected: true };
    expect(await readCachedResearch("salazar")).toBeNull();
  });

  test("returns a parseable entry", async () => {
    readResult = { ...sampleResearch("Salazar", familyContext) };
    const cached = await readCachedResearch("salazar");
    expect(cached?.normalizedSurname).toBe("salazar");
  });

  test("does not touch the database when disabled", async () => {
    process.env.RESEARCH_CACHE_ENABLED = "false";
    expect(await readCachedResearch("salazar")).toBeNull();
    await writeCachedResearch(sampleResearch("Salazar", familyContext));
    expect(calls).toHaveLength(0);
  });
});

describe("visual brief cache", () => {
  test("keys on surname and style together", async () => {
    const research = sampleResearch("Salazar", familyContext);
    const brief = await buildVisualBrief(research, "iberian-medieval");

    await writeCachedVisualBrief("salazar", "iberian-medieval", brief);

    const write = calls.find(
      (call) => call.name === "write_heraldia_visual_brief_cache",
    );
    expect(write?.args.p_normalized_surname).toBe("salazar");
    expect(write?.args.p_style).toBe("iberian-medieval");
  });

  test("treats an entry that fails the current schema as a miss", async () => {
    readResult = { surname: "Salazar", emblemType: "not-a-real-type" };
    expect(
      await readCachedVisualBrief("salazar", "iberian-medieval"),
    ).toBeNull();
  });

  test("does not touch the database when disabled", async () => {
    process.env.RESEARCH_CACHE_ENABLED = "false";
    expect(
      await readCachedVisualBrief("salazar", "iberian-medieval"),
    ).toBeNull();
    expect(calls).toHaveLength(0);
  });
});
