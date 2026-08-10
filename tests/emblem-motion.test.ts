import { describe, expect, test } from "bun:test";

import {
  clampCameraDistance,
  DEFAULT_CAMERA_DISTANCE,
  DEFAULT_FRONT_ROTATION,
  FRONT_ORBIT_PERIOD_SECONDS,
  frontOrbitAt,
  MAX_CAMERA_DISTANCE,
  MIN_CAMERA_DISTANCE,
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

  test("keeps zoom within useful bounds around the default distance", () => {
    expect(DEFAULT_CAMERA_DISTANCE).toBeGreaterThan(MIN_CAMERA_DISTANCE);
    expect(DEFAULT_CAMERA_DISTANCE).toBeLessThan(MAX_CAMERA_DISTANCE);
    expect(clampCameraDistance(0)).toBe(MIN_CAMERA_DISTANCE);
    expect(clampCameraDistance(100)).toBe(MAX_CAMERA_DISTANCE);
  });
});
