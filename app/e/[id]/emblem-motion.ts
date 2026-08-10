const FULL_CIRCLE = Math.PI * 2;

export const FRONT_ORBIT_PERIOD_SECONDS = 28;
export const DEFAULT_FRONT_ROTATION = { x: -0.09, y: -0.24 } as const;

export function frontOrbitAt(elapsedSeconds: number) {
  const phase = (elapsedSeconds / FRONT_ORBIT_PERIOD_SECONDS) * FULL_CIRCLE;
  return {
    x: Math.sin(phase) * 0.055,
    y: Math.cos(phase) * 0.12,
  };
}
