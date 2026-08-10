import { describe, expect, test } from "bun:test";

import {
  DEFAULT_FRONT_ROTATION,
  FRONT_ORBIT_PERIOD_SECONDS,
  frontOrbitAt,
} from "@/app/e/[id]/emblem-motion";

describe("default emblem motion", () => {
  test("completes a slow, bounded front-facing orbit", () => {
    const samples = Array.from({ length: 121 }, (_, index) =>
      frontOrbitAt((index / 120) * FRONT_ORBIT_PERIOD_SECONDS),
    );

    expect(frontOrbitAt(0).y).toBeCloseTo(0.12);
    expect(frontOrbitAt(FRONT_ORBIT_PERIOD_SECONDS).y).toBeCloseTo(0.12);
    expect(
      Math.max(...samples.map(({ x }) => Math.abs(x))),
    ).toBeLessThanOrEqual(0.055);
    expect(
      Math.max(...samples.map(({ y }) => Math.abs(y))),
    ).toBeLessThanOrEqual(0.12);
    expect(
      samples.every(
        ({ y }) => Math.abs(DEFAULT_FRONT_ROTATION.y + y) < Math.PI / 2,
      ),
    ).toBe(true);
  });
});
