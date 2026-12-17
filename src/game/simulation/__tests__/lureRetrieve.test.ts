import { describe, expect, it } from 'vitest';
import { getLureById } from '@/data/lures';
import { applyRetrieveImpulse, computeRetrieveImpulse, stepLureState } from '@/game/simulation/lureRetrieve';
import type { LureState } from '@/game/simulation/types';

describe('lureRetrieve', () => {
  it('classifies downward swipes accurately into SLOW, STEADY, TWITCH, and FAST', () => {
    const slow = computeRetrieveImpulse({ dyPx: 120, durationMs: 700, viewportHeightPx: 844 });
    const steady = computeRetrieveImpulse({ dyPx: 180, durationMs: 420, viewportHeightPx: 844 });
    const twitch = computeRetrieveImpulse({ dyPx: 68, durationMs: 85, viewportHeightPx: 844 });
    const fast = computeRetrieveImpulse({ dyPx: 260, durationMs: 200, viewportHeightPx: 844 });

    expect(slow?.cadence).toBe('SLOW');
    expect(steady?.cadence).toBe('STEADY');
    expect(twitch?.cadence).toBe('TWITCH');
    expect(fast?.cadence).toBe('FAST');
  });

  it('queues smooth pull proportional to swipe distance and speed without single-frame teleportation', () => {
    const initial: LureState = {
      x: 0.1,
      depth: 0.8,
      waterColumn: 0.5,
      lastCadence: null,
      cadenceTimerSec: 0,
      flashPulse: 0,
      velocityDepth: 0,
      pendingPullDepth: 0,
      pullSpeedPerSec: 0,
    };
    const lure = getLureById('minnow');
    const shortPull = computeRetrieveImpulse({ dyPx: 45, durationMs: 300, viewportHeightPx: 844 })!;
    const longFastPull = computeRetrieveImpulse({ dyPx: 260, durationMs: 180, viewportHeightPx: 844 })!;

    let afterShort = applyRetrieveImpulse(initial, shortPull, lure);
    let afterLong = applyRetrieveImpulse(initial, longFastPull, lure);

    expect(afterShort.depth).toBe(initial.depth);
    expect(afterShort.pendingPullDepth).toBeGreaterThan(0);
    expect(afterLong.pendingPullDepth).toBeGreaterThan(afterShort.pendingPullDepth);

    for (let i = 0; i < 16; i += 1) {
      const prevShortDepth = afterShort.depth;
      const prevLongDepth = afterLong.depth;
      afterShort = stepLureState(afterShort, lure, 0.05);
      afterLong = stepLureState(afterLong, lure, 0.05);
      expect(afterShort.depth).toBeLessThanOrEqual(prevShortDepth);
      expect(afterLong.depth).toBeLessThanOrEqual(prevLongDepth);
    }

    expect(afterShort.depth).toBeLessThan(initial.depth);
    expect(afterLong.depth).toBeLessThan(afterShort.depth);
  });

  it('steps buoyancy so topwater floats up and sinking lures sink down', () => {
    const base: LureState = {
      x: 0,
      depth: 0.6,
      waterColumn: 0.5,
      lastCadence: null,
      cadenceTimerSec: 0,
      flashPulse: 0,
      velocityDepth: 0,
      pendingPullDepth: 0,
      pullSpeedPerSec: 0,
    };

    const popperAfter = stepLureState(base, getLureById('topwater_popper'), 1.0);
    const crankAfter = stepLureState(base, getLureById('crankbait'), 1.0);

    expect(popperAfter.waterColumn).toBeLessThan(base.waterColumn);
    expect(crankAfter.waterColumn).toBeGreaterThan(base.waterColumn);
  });
});
