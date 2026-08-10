import { describe, expect, test } from "bun:test";
import { asSchema } from "ai";

import { countryCodeToFlag } from "@/lib/geography/country-flag";
import {
  geographicPlaceSchema,
  surnameResearchOutputSchema,
} from "@/lib/schemas/research";
import { visualBriefOutputSchema } from "@/lib/schemas/visual-brief";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function countryCodeObjects(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(countryCodeObjects);
  if (!isRecord(value)) return [];
  const properties = value.properties;
  const current =
    isRecord(properties) && "countryCode" in properties ? [value] : [];
  return [...current, ...Object.values(value).flatMap(countryCodeObjects)];
}

describe("country flags", () => {
  test("turns an ISO alpha-2 code into its flag emoji", () => {
    expect(countryCodeToFlag("PE")).toBe("🇵🇪");
    expect(countryCodeToFlag("es")).toBe("🇪🇸");
    expect(countryCodeToFlag("PER")).toBeNull();
  });

  test("keeps cached geographic places without a country code compatible", () => {
    const place = geographicPlaceSchema.parse({
      country: "Peru",
      region: null,
      provinceOrDepartment: null,
      locality: null,
      coordinates: null,
    });

    expect(place.countryCode).toBeNull();
  });

  test("requires country codes in every model-facing geographic object", async () => {
    const schemas = await Promise.all([
      asSchema(surnameResearchOutputSchema).jsonSchema,
      asSchema(visualBriefOutputSchema).jsonSchema,
    ]);
    const geographicObjects = schemas.flatMap(countryCodeObjects);

    expect(geographicObjects.length).toBeGreaterThan(0);
    for (const object of geographicObjects) {
      expect(object.required).toBeArray();
      expect(object.required).toContain("countryCode");
    }
  });
});
