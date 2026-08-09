import { describe, expect, test } from "bun:test";

import {
  heraldiaInputSchema,
  normalizeSurnameForSearch,
  surnameSchema,
} from "@/lib/schemas/input";

describe("surname input", () => {
  test("accepts Unicode names and preserves diacritics", () => {
    expect(surnameSchema.parse("  Tarmeño  ")).toBe("Tarmeño");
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

  test("requires exactly one surname", () => {
    const base = { familyContext: {}, style: "traditional-heraldic" };
    expect(
      heraldiaInputSchema.safeParse({ ...base, surname: "Noriega" }).success,
    ).toBe(true);
    expect(
      heraldiaInputSchema.safeParse({
        ...base,
        surnames: ["Noriega", "Tarmeno"],
      }).success,
    ).toBe(false);
    expect(
      heraldiaInputSchema.safeParse({ ...base, surname: "" }).success,
    ).toBe(false);
  });
});
