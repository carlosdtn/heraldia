import { describe, expect, test } from "bun:test";

import { isValidPngBase64 } from "@/lib/image/validate-png";

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

describe("image validation", () => {
  test("accepts PNG data and rejects invalid base64 content", () => {
    expect(isValidPngBase64(PNG)).toBe(true);
    expect(isValidPngBase64("not-an-image")).toBe(false);
  });
});
