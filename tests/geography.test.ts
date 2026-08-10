import { describe, expect, test } from "bun:test";

import { countryCodeToFlag } from "@/lib/geography/country-flag";
import { geographicPlaceSchema } from "@/lib/schemas/research";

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
});
