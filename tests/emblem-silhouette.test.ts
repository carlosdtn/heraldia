import { describe, expect, test } from "bun:test";

import { extractEmblemSilhouette } from "@/app/e/[id]/emblem-silhouette";

function pixels(width: number, height: number, color: readonly number[]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    data.set(color, index * 4);
  }
  return data;
}

describe("emblem silhouette extraction", () => {
  test("preserves the alpha silhouette of transparent PNG content", () => {
    const width = 20;
    const height = 20;
    const data = pixels(width, height, [160, 30, 50, 0]);
    for (let y = 4; y < 16; y += 1) {
      for (let x = 5; x < 15; x += 1) {
        data[(y * width + x) * 4 + 3] = 255;
      }
    }

    const mask = extractEmblemSilhouette(data, width, height);
    expect(mask).not.toBeNull();
    expect(mask?.[0]).toBe(0);
    expect(mask?.[10 * width + 10]).toBe(255);
  });

  test("removes a plain opaque background around a centered emblem", () => {
    const width = 32;
    const height = 32;
    const data = pixels(width, height, [235, 225, 205, 255]);
    for (let y = 7; y < 26; y += 1) {
      const inset = Math.floor(Math.abs(y - 15) * 0.25);
      for (let x = 7 + inset; x < 25 - inset; x += 1) {
        const offset = (y * width + x) * 4;
        data[offset] = 70;
        data[offset + 1] = 100;
        data[offset + 2] = 55;
      }
    }

    const mask = extractEmblemSilhouette(data, width, height);
    expect(mask).not.toBeNull();
    expect(mask?.[0]).toBe(0);
    expect(mask?.[16 * width + 16]).toBe(255);
  });

  test("returns null when an opaque image has no detectable subject", () => {
    const data = pixels(20, 20, [235, 225, 205, 255]);
    expect(extractEmblemSilhouette(data, 20, 20)).toBeNull();
  });
});
