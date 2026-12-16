export const LOGICAL_WIDTH = 180;
export const LOGICAL_HEIGHT = 320;

export const LAKE_HORIZON_Y = 104;
export const LAKE_SHORE_Y = 266;

export interface ProjectedLakePoint {
  x: number;
  y: number;
  scale: number;
  hazeAlpha: number;
}

/**
 * Projects normalized lake coordinates (x in [-1, 1], depth in [0=near, 1=far])
 * into logical 180x320 screen coordinates with non-linear foreshortening.
 * Objects far away are smaller and slightly hazed; near objects are larger and crisp.
 */
export function projectLakePoint(xNorm: number, depthNorm: number): ProjectedLakePoint {
  const clampedDepth = Math.max(0, Math.min(1, depthNorm));
  const nearFactor = 1 - clampedDepth; // 1 = near shore, 0 = horizon

  const y = LAKE_HORIZON_Y + (LAKE_SHORE_Y - LAKE_HORIZON_Y) * Math.pow(nearFactor, 1.45);
  const halfSpanX = 28 + 60 * nearFactor;
  const x = LOGICAL_WIDTH * 0.5 + xNorm * halfSpanX;
  const scale = 0.36 + 0.99 * Math.pow(nearFactor, 1.15);
  const hazeAlpha = clampedDepth * 0.34;

  return { x, y, scale, hazeAlpha };
}

export interface ProjectedTankDepth {
  scale: number;
  tintAlpha: number;
}

/**
 * Scales fish & plants inside the 3-depth-layer Glass Tank.
 * zNorm: 0 = back glass (smaller, bluish), 1 = front glass (larger, crisp).
 */
export function projectTankDepth(zNorm: number): ProjectedTankDepth {
  const z = Math.max(0, Math.min(1, zNorm));
  return {
    scale: 0.68 + z * 0.62,
    tintAlpha: (1 - z) * 0.28,
  };
}
