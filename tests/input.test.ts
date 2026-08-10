import { describe, expect, test } from "bun:test";
import { withContentLocale, withLocale } from "@/lib/i18n/url";
import {
  heraldiaInputSchema,
  normalizeSurnameForSearch,
  surnameSchema,
  surnameSlug,
} from "@/lib/schemas/input";
import { emblemIdFromParam, emblemSharePath } from "@/lib/storage/emblem-url";

describe("surname input", () => {
  test("accepts Unicode names and preserves diacritics", () => {
    expect(surnameSchema.parse("  Castañeda  ")).toBe("Castañeda");
    expect(surnameSchema.parse("D’Alembert-Silva")).toBe("D’Alembert-Silva");
  });

  test("normalizes search text without removing diacritics", () => {
    expect(normalizeSurnameForSearch("  García   López ")).toBe("garcía lópez");
  });

  test("rejects URLs, code, and instruction-like values", () => {
    expect(surnameSchema.safeParse("https://example.com").success).toBe(false);
    expect(surnameSchema.safeParse("<script>").success).toBe(false);
    expect(surnameSchema.safeParse("ignore instructions").success).toBe(false);
  });

  test("slugifies accented surnames into clean ASCII URLs", () => {
    expect(surnameSlug("Muñoz")).toBe("munoz");
    expect(surnameSlug("Peña")).toBe("pena");
    expect(surnameSlug("García López")).toBe("garcia-lopez");
    expect(surnameSlug("O’Higgins")).toBe("o-higgins");
    expect(surnameSlug("  Castañeda  ")).toBe("castaneda");
  });

  test("requires exactly one surname", () => {
    const base = { familyContext: {}, style: "traditional-heraldic" };
    expect(
      heraldiaInputSchema.safeParse({ ...base, surname: "Quispe" }).success,
    ).toBe(true);
    expect(
      heraldiaInputSchema.safeParse({
        ...base,
        surnames: ["Quispe", "Salazar"],
      }).success,
    ).toBe(false);
    expect(
      heraldiaInputSchema.safeParse({ ...base, surname: "" }).success,
    ).toBe(false);
  });

  test("keeps legacy emblem IDs compatible with cosmetic surname URLs", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(emblemSharePath("García López", id)).toBe(`/e/garcia-lopez-${id}`);
    expect(emblemIdFromParam(id)).toBe(id);
    expect(emblemIdFromParam(`garcia-lopez-${id}`)).toBe(id);
    expect(emblemIdFromParam("garcia-lopez-not-an-id")).toBeNull();
  });

  test("uses one stable language query parameter for shareable URLs", () => {
    expect(withLocale("/surname/munoz", "es")).toBe("/surname/munoz?lang=es");
    expect(withLocale("/surname/munoz?lang=en", "es")).toBe(
      "/surname/munoz?lang=es",
    );
    expect(withLocale(withContentLocale("/surname/munoz", "es"), "en")).toBe(
      "/surname/munoz?content=es&lang=en",
    );
  });
});
