import { getRodStats } from '@/data/upgrades';
import type { CastGestureInput, CastTarget } from '@/game/simulation/types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes the 3D-projected landing point on the lake from an upward swipe gesture.
 * - Lateral direction comes from swipe angle clamped to [-35deg, +35deg].
 * - Depth comes from swipe distance & speed multiplied by current rod castPower.
 */
export function computeCastTarget(
  gesture: CastGestureInput,
  rodLevel: number,
  viewportHeightPx = 800,
): CastTarget | null {
  // Must be a clear upward swipe (negative dy)
  if (gesture.dyPx > -28) {
    return null;
  }

  const upwardPx = Math.abs(gesture.dyPx);
  const safeDurationMs = clamp(gesture.durationMs, 45, 900);
  const speedPxPerSec = (upwardPx / safeDurationMs) * 1000;

  // Angle relative to straight up (-dy)
  const rawAngleRad = Math.atan2(gesture.dxPx, upwardPx);
  const maxAngleRad = (35 * Math.PI) / 180;
  const clampedAngle = clamp(rawAngleRad, -maxAngleRad, maxAngleRad);
  const x = clamp((clampedAngle / maxAngleRad) * 0.88, -0.88, 0.88);

  const lengthNorm = clamp(upwardPx / (viewportHeightPx * 0.34), 0.12, 1.0);
  const speedNorm = clamp((speedPxPerSec - 120) / 850, 0.1, 1.0);
  const gesturePower = clamp(0.68 * lengthNorm + 0.32 * speedNorm, 0.12, 1.0);

  const rod = getRodStats(rodLevel);
  const depth = clamp(0.18 + gesturePower * 0.8 * rod.castPower, 0.18, 0.98);

  const flightDurationSec = clamp(0.42 + depth * 0.42, 0.42, 0.86);

  return {
    x,
    depth,
    flightDurationSec,
  };
}
