import { beforeEach, describe, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));

type RpcResult = { data: unknown; error: null };
type RpcHandler = (
  name: string,
  args?: Record<string, unknown>,
) => Promise<RpcResult>;

let calls: Array<{ name: string; args?: Record<string, unknown> }> = [];
let rpcHandler: RpcHandler = async () => ({ data: null, error: null });

mock.module("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: () => ({
    rpc: async (name: string, args?: Record<string, unknown>) => {
      calls.push({ name, args });
      return rpcHandler(name, args);
    },
  }),
}));

const { registerSurnamePage, getSurnamePage } = await import(
  "@/lib/research/surname-pages"
);
const { sampleResearch } = await import("@/lib/fixtures/sample-research");

beforeEach(() => {
  calls = [];
  rpcHandler = async () => ({ data: null, error: null });
});

describe("permanent surname slugs", () => {
  test("sends a normalized, accent-free base slug to the transactional registry", async () => {
    rpcHandler = async () => ({ data: "munoz", error: null });
    expect(await registerSurnamePage("muñoz", "Muñoz")).toBe("munoz");
    expect(calls[0]).toEqual({
      name: "register_heraldia_surname_page",
      args: {
        p_normalized_surname: "muñoz",
        p_display_surname: "Muñoz",
        p_base_slug: "munoz",
      },
    });
  });

  test("accepts a deterministic numeric suffix returned for a collision", async () => {
    rpcHandler = async () => ({ data: "munoz-2", error: null });
    expect(await registerSurnamePage("muñoz-variant", "Muñoz")).toBe("munoz-2");
  });

  test("rejects malformed public slugs without querying Supabase", async () => {
    expect(await getSurnamePage("Muñoz/../../admin", "en")).toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("never exposes family context from a canonical surname page", async () => {
    rpcHandler = async (name) => ({
      data:
        name === "read_heraldia_surname_page"
          ? [
              {
                slug: "castaneda",
                normalized_surname: "castañeda",
                display_surname: "Castañeda",
                research: sampleResearch("Castañeda", {
                  countryOrRegion: "Peru",
                  locality: "Tarma",
                }),
                research_created_at: "2026-08-10T00:00:00.000Z",
                research_expires_at: "2026-09-09T00:00:00.000Z",
              },
            ]
          : null,
      error: null,
    });

    const page = await getSurnamePage("castaneda", "es");
    expect(page?.research?.familyBranch).toBeNull();
    expect(JSON.stringify(page)).not.toContain("Tarma");
    expect(calls[0]?.args).toEqual({
      p_slug: "castaneda",
      p_locale: "es",
    });
  });

  test("migration serializes concurrent assignments and enforces unique slugs", async () => {
    const migration = await Bun.file(
      new URL(
        "../supabase/migrations/20260810030000_create_surname_pages.sql",
        import.meta.url,
      ),
    ).text();

    expect(migration).toContain("pg_advisory_xact_lock");
    expect(migration).toContain("slug text not null unique");
    expect(migration).toContain(
      "v_candidate := p_base_slug || '-' || v_suffix",
    );
  });
});
