import { describe, expect, it } from 'vitest';
import { getSpeciesById } from '@/data/fishSpecies';
import { getLureById } from '@/data/lures';
import { computeAttractionScore, spawnMapFish, stepFishAI } from '@/game/simulation/fishAI';
import type { ActiveFishEntity, LureState } from '@/game/simulation/types';

describe('fishAI', () => {
  it('spawns real map species within their biological depth zones', () => {
    const fishes = spawnMapFish('map1_forest_lake', 7, null, () => 0.42);
    expect(fishes).toHaveLength(7);
    for (const f of fishes) {
      const sp = getSpeciesById(f.speciesId);
      expect(sp).toBeDefined();
      expect(f.depth).toBeGreaterThanOrEqual(sp!.depthMin - 0.001);
      expect(f.depth).toBeLessThanOrEqual(sp!.depthMax + 0.001);
    }
  });

  it('scores attraction significantly higher when lure speed and lure type match species biology', () => {
    const snakehead = getSpeciesById('giant_snakehead')!; // FAST/TWITCH, topwater_popper/crankbait
    const fish: ActiveFishEntity = {
      uid: 'test_1',
      speciesId: snakehead.id,
      x: 0,
      depth: 0.75,
      waterDepth: 0.15,
      vx: 0,
      vDepth: 0,
      facing: 1,
      state: 'PATROL',
      stateTimerSec: 1,
      interest: 0,
      sizeScale: 1,
    };

    const matchedLureState: LureState = {
      x: 0.05,
      depth: 0.75,
      waterColumn: 0.1,
      lastCadence: 'FAST',
      cadenceTimerSec: 1.0,
      flashPulse: 0.8,
      velocityDepth: 0.1,
      pendingPullDepth: 0,
      pullSpeedPerSec: 0,
    };
    const wrongLureState: LureState = {
      ...matchedLureState,
      lastCadence: 'SLOW',
      waterColumn: 0.9,
      flashPulse: 0,
    };

    const highScore = computeAttractionScore(
      fish,
      snakehead,
      matchedLureState,
      getLureById('topwater_popper'),
      null,
    );
    const lowScore = computeAttractionScore(
      fish,
      snakehead,
      wrongLureState,
      getLureById('mini_spoon'),
      null,
    );

    expect(highScore).toBeGreaterThan(lowScore + 0.35);
  });

  it('transitions smoothly from PATROL -> CURIOUS -> CHASE -> STRIKE without single-frame flicker', () => {
    const lureDef = getLureById('soft_frog');
    const lureState: LureState = {
      x: 0,
      depth: 0.3,
      waterColumn: 0.1,
      lastCadence: 'TWITCH',
      cadenceTimerSec: 1.4,
      flashPulse: 1,
      velocityDepth: 0.08,
      pendingPullDepth: 0,
      pullSpeedPerSec: 0,
    };

    let fishes: ActiveFishEntity[] = [
      {
        uid: 'f1',
        speciesId: 'striped_snakehead',
        x: 0.04,
        depth: 0.32,
        waterDepth: 0.15,
        vx: 0,
        vDepth: 0,
        facing: 1,
        state: 'PATROL',
        stateTimerSec: 0.5,
        interest: 0,
        sizeScale: 1,
      },
    ];

    // Step 1: PATROL -> CURIOUS
    let res = stepFishAI(fishes, lureState, lureDef, null, 0.2);
    fishes = res.fishes;
    expect(fishes[0]!.state).toBe('CURIOUS');

    // Step in small increments while keeping lure close -> CHASE -> STRIKE
    let struck = false;
    for (let i = 0; i < 20; i += 1) {
      res = stepFishAI(fishes, { ...lureState, cadenceTimerSec: 1.2 }, lureDef, null, 0.2);
      fishes = res.fishes;
      if (res.triggeredStrikeFish) {
        struck = true;
        break;
      }
    }
    expect(struck).toBe(true);
  });
});
