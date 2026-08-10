import { describe, expect, test } from "bun:test";

import {
  heraldiaInputSchema,
  normalizeSurnameForSearch,
  surnameSchema,
  surnameSlug,
} from "@/lib/schemas/input";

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
});
