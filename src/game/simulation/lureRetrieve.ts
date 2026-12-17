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
 * Queues a smooth retrieve glide onto the lure state instead of teleporting in one frame.
 */
export function applyRetrieveImpulse(
  lureState: LureState,
  impulse: RetrieveImpulse,
  _lureDef: LureDefinition,
): LureState {
  const maxPending = Math.max(0, lureState.depth - 0.04);
  const pendingPullDepth = clamp(
    lureState.pendingPullDepth + impulse.pullDistance,
    0,
    maxPending,
  );

  const baseRate =
    impulse.cadence === 'FAST'
      ? 0.86
      : impulse.cadence === 'TWITCH'
        ? 0.68
        : impulse.cadence === 'STEADY'
          ? 0.42
          : 0.24;
  const speedMultiplier = clamp(impulse.speedPxPerSec / 650, 0.75, 1.35);
  const pullSpeedPerSec = baseRate * speedMultiplier;

  return {
    ...lureState,
    lastCadence: impulse.cadence,
    cadenceTimerSec: 1.4,
    flashPulse: impulse.cadence === 'TWITCH' ? 1.0 : 0.65,
    velocityDepth: Math.max(lureState.velocityDepth, pullSpeedPerSec * 0.5),
    pendingPullDepth,
    pullSpeedPerSec,
  };
}

/**
 * Advances smooth lure glide toward shore, water column swimming band, and idle buoyancy.
 */
export function stepLureState(
  lureState: LureState,
  lureDef: LureDefinition,
  dtSec: number,
): LureState {
  const nextTimer = Math.max(0, lureState.cadenceTimerSec - dtSec);
  const nextFlash = Math.max(0, lureState.flashPulse - dtSec * 1.6);

  let nextDepth = lureState.depth;
  let nextX = lureState.x;
  let nextPending = lureState.pendingPullDepth;
  let nextCol = lureState.waterColumn;
  let nextVelocity = Math.max(0, lureState.velocityDepth - dtSec * 1.4);

  if (lureState.pendingPullDepth > 0.0001 && dtSec > 0) {
    const easeFactor = 0.35 + 0.65 * clamp(lureState.pendingPullDepth / 0.14, 0, 1);
    const activeRate = Math.max(0.1, lureState.pullSpeedPerSec * easeFactor);
    const stepDepth = Math.min(lureState.pendingPullDepth, activeRate * dtSec);

    nextDepth = clamp(lureState.depth - stepDepth, 0, 1);
    nextPending = Math.max(0, lureState.pendingPullDepth - stepDepth);
    nextX = lureState.x * (1 - stepDepth * 0.38);
    nextVelocity = stepDepth / dtSec;

    const targetMidCol = (lureDef.preferredDepthMin + lureDef.preferredDepthMax) * 0.5;
    const speedLift =
      lureState.lastCadence === 'FAST'
        ? -0.18
        : lureState.lastCadence === 'TWITCH'
          ? -0.1
          : lureState.lastCadence === 'STEADY'
            ? 0
            : 0.08;
    const blend = Math.min(1, stepDepth * 8);
    nextCol = clamp(
      lureState.waterColumn + (targetMidCol + speedLift - lureState.waterColumn) * blend,
      0,
      1,
    );
  } else {
    nextCol = clamp(lureState.waterColumn + lureDef.sinkRatePerSec * dtSec, 0, 1);
  }

  return {
    ...lureState,
    x: nextX,
    depth: nextDepth,
    waterColumn: nextCol,
    cadenceTimerSec: nextTimer,
    lastCadence: nextTimer > 0 ? lureState.lastCadence : null,
    flashPulse: nextFlash,
    velocityDepth: nextVelocity,
    pendingPullDepth: nextPending,
    pullSpeedPerSec: nextPending > 0.0001 ? lureState.pullSpeedPerSec : 0,
  };
}
