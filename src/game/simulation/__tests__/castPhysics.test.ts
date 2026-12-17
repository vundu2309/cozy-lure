import { describe, expect, it } from 'vitest';
import { computeCastTarget } from '@/game/simulation/castPhysics';

describe('castPhysics', () => {
  it('rejects downward or tiny swipes as invalid casts', () => {
    expect(computeCastTarget({ dxPx: 0, dyPx: 50, durationMs: 200 }, 1)).toBeNull();
    expect(computeCastTarget({ dxPx: 0, dyPx: -15, durationMs: 200 }, 1)).toBeNull();
  });

  it('casts further when swipe is stronger and rod level is higher, including deliberate long drags', () => {
    const gentle = computeCastTarget({ dxPx: 0, dyPx: -70, durationMs: 450 }, 1, 844);
    const deliberateLong = computeCastTarget({ dxPx: 0, dyPx: -300, durationMs: 650 }, 1, 844);
    const strong = computeCastTarget({ dxPx: 0, dyPx: -340, durationMs: 180 }, 1, 844);
    const strongLv5 = computeCastTarget({ dxPx: 0, dyPx: -340, durationMs: 180 }, 5, 844);

    expect(gentle).not.toBeNull();
    expect(deliberateLong).not.toBeNull();
    expect(strong).not.toBeNull();
    expect(strongLv5).not.toBeNull();
    expect(deliberateLong!.depth).toBeGreaterThanOrEqual(0.7);
    expect(strong!.depth).toBeGreaterThanOrEqual(0.82);
    expect(strong!.depth).toBeGreaterThan(gentle!.depth);
    expect(strongLv5!.depth).toBeGreaterThanOrEqual(0.95);
    expect(strongLv5!.depth).toBeGreaterThanOrEqual(strong!.depth);
  });

  it('maps left and right swipe angles to horizontal lake targets clamped inside bounds', () => {
    const left = computeCastTarget({ dxPx: -160, dyPx: -200, durationMs: 220 }, 2, 844);
    const right = computeCastTarget({ dxPx: 160, dyPx: -200, durationMs: 220 }, 2, 844);

    expect(left!.x).toBeLessThan(-0.3);
    expect(right!.x).toBeGreaterThan(0.3);
    expect(left!.x).toBeGreaterThanOrEqual(-0.88);
    expect(right!.x).toBeLessThanOrEqual(0.88);
  });
});
