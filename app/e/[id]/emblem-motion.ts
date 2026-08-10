const FULL_CIRCLE = Math.PI * 2;

export const FRONT_ORBIT_PERIOD_SECONDS = 28;
export const DEFAULT_FRONT_ROTATION = { x: -0.09, y: -0.24 } as const;
export const DEFAULT_CAMERA_DISTANCE = 6.85;
export const MIN_CAMERA_DISTANCE = 5.35;
export const MAX_CAMERA_DISTANCE = 8.8;
export const CAMERA_ZOOM_STEP = 0.5;

export function clampCameraDistance(distance: number) {
  return Math.min(MAX_CAMERA_DISTANCE, Math.max(MIN_CAMERA_DISTANCE, distance));
}

export function frontOrbitAt(elapsedSeconds: number) {
  const phase = (elapsedSeconds / FRONT_ORBIT_PERIOD_SECONDS) * FULL_CIRCLE;
  return {
    x: Math.sin(phase) * 0.055,
    y: Math.cos(phase) * 0.12,
  };
}
