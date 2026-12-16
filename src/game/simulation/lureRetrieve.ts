import { clamp } from '@/game/simulation/castPhysics';
import type {
  LureDefinition,
  LureState,
  RetrieveCadence,
  RetrieveGestureInput,
  RetrieveImpulse,
} from '@/game/simulation/types';

/**
 * Classifies a downward swipe gesture into one of 4 retrieve cadences
 * and computes pull distance proportional to swipe length & speed.
 */
export function computeRetrieveImpulse(
  gesture: RetrieveGestureInput,
  rodLureAction = 1.0,
): RetrieveImpulse | null {
  if (gesture.dyPx < 10) {
    return null;
  }

  const safeHeight = Math.max(320, gesture.viewportHeightPx);
  const safeDurationMs = clamp(gesture.durationMs, 35, 1400);
  const speedPxPerSec = (gesture.dyPx / safeDurationMs) * 1000;

  let cadence: RetrieveCadence;
  if (speedPxPerSec < 260) {
    cadence = 'SLOW';
  } else if (speedPxPerSec < 580) {
    cadence = 'STEADY';
  } else if (gesture.dyPx < 95) {
    cadence = 'TWITCH';
  } else {
    cadence = 'FAST';
  }

  const lenNorm = clamp(gesture.dyPx / safeHeight, 0.02, 0.48);
  const speedFactor = clamp(0.75 + speedPxPerSec / 1800, 0.75, 1.45);
  const pullDistance = clamp(lenNorm * 0.34 * speedFactor * rodLureAction, 0.025, 0.24);

  return {
    cadence,
    pullDistance,
    speedPxPerSec,
  };
}

/**
 * Applies a retrieve impulse to the lure state.
 * Moves lure closer to shore (depth decreases toward 0) and adjusts its water column.
 */
export function applyRetrieveImpulse(
  lureState: LureState,
  impulse: RetrieveImpulse,
  lureDef: LureDefinition,
): LureState {
  const nextDepth = clamp(lureState.depth - impulse.pullDistance, 0, 1);

  // Pull pulls lure toward its preferred swimming band; twitch/fast lift it slightly
  const targetMidCol = (lureDef.preferredDepthMin + lureDef.preferredDepthMax) * 0.5;
  const speedLift =
    impulse.cadence === 'FAST'
      ? -0.18
      : impulse.cadence === 'TWITCH'
        ? -0.1
        : impulse.cadence === 'STEADY'
          ? 0
          : 0.08;

  const nextCol = clamp(
    lureState.waterColumn + (targetMidCol + speedLift - lureState.waterColumn) * 0.45,
    0,
    1,
  );

  return {
    ...lureState,
    depth: nextDepth,
    waterColumn: nextCol,
    lastCadence: impulse.cadence,
    cadenceTimerSec: 1.4,
    flashPulse: impulse.cadence === 'TWITCH' ? 1.0 : 0.65,
    velocityDepth: impulse.pullDistance,
  };
}

/**
 * Advances lure vertical buoyancy/sinking when idle between swipes.
 */
export function stepLureState(
  lureState: LureState,
  lureDef: LureDefinition,
  dtSec: number,
): LureState {
  const nextCol = clamp(lureState.waterColumn + lureDef.sinkRatePerSec * dtSec, 0, 1);
  const nextTimer = Math.max(0, lureState.cadenceTimerSec - dtSec);
  const nextFlash = Math.max(0, lureState.flashPulse - dtSec * 1.6);

  return {
    ...lureState,
    waterColumn: nextCol,
    cadenceTimerSec: nextTimer,
    lastCadence: nextTimer > 0 ? lureState.lastCadence : null,
    flashPulse: nextFlash,
    velocityDepth: Math.max(0, lureState.velocityDepth - dtSec * 0.8),
  };
}
