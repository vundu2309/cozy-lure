import { getSpeciesById, getSpeciesForMap } from '@/data/fishSpecies';
import { clamp } from '@/game/simulation/castPhysics';
import type {
  ActiveBuff,
  ActiveFishEntity,
  FishSpecies,
  LureDefinition,
  LureState,
} from '@/game/simulation/types';

function pickWeightedSpecies(speciesList: FishSpecies[], rareBonus: number, rng: () => number): FishSpecies {
  const weights = speciesList.map((sp) => {
    const base =
      sp.rarity === 'common'
        ? 45
        : sp.rarity === 'uncommon'
          ? 26
          : sp.rarity === 'rare'
            ? 14 * (1 + rareBonus)
            : 6 * (1 + rareBonus * 1.4);
    return base;
  });

  const total = weights.reduce((acc, w) => acc + w, 0);
  let roll = rng() * total;
  for (let i = 0; i < speciesList.length; i += 1) {
    roll -= weights[i] ?? 0;
    if (roll <= 0) {
      return speciesList[i]!;
    }
  }
  return speciesList[0]!;
}

function getColumnNumeric(col: 'top' | 'mid' | 'bottom'): number {
  if (col === 'top') return 0.15;
  if (col === 'mid') return 0.5;
  return 0.82;
}

export function spawnMapFish(
  mapId: string,
  count: number,
  activeBuff: ActiveBuff | null,
  rng: () => number = Math.random,
): ActiveFishEntity[] {
  const pool = getSpeciesForMap(mapId);
  if (pool.length === 0) return [];

  const rareBonus = activeBuff?.buffType === 'rare_chance' ? activeBuff.magnitude : 0;
  const entities: ActiveFishEntity[] = [];

  for (let i = 0; i < count; i += 1) {
    const sp = pickWeightedSpecies(pool, rareBonus, rng);
    const depth = sp.depthMin + rng() * (sp.depthMax - sp.depthMin);
    const x = -0.82 + rng() * 1.64;
    const facing: 1 | -1 = rng() > 0.5 ? 1 : -1;
    const sizeScale = clamp(0.75 + (sp.lengthMaxCm / 90) * 0.65, 0.7, 1.4);

    entities.push({
      uid: `fish_${i}_${Math.floor(rng() * 1e6)}`,
      speciesId: sp.id,
      x,
      depth,
      waterDepth: getColumnNumeric(sp.waterColumn),
      vx: facing * (0.04 + rng() * 0.05),
      vDepth: (rng() - 0.5) * 0.02,
      facing,
      state: 'PATROL',
      stateTimerSec: 0,
      interest: 0,
      sizeScale,
    });
  }

  return entities;
}

export function computeAttractionScore(
  fish: ActiveFishEntity,
  species: FishSpecies,
  lureState: LureState,
  lureDef: LureDefinition,
  activeBuff: ActiveBuff | null,
): number {
  if (!lureState.lastCadence) {
    return 0;
  }

  const cadenceMatch = species.preferredSpeeds.includes(lureState.lastCadence) ? 0.52 : 0.08;
  const lureMatch = species.preferredLures.includes(lureDef.id) ? 0.34 : 0.12;
  const colDiff = Math.abs(fish.waterDepth - lureState.waterColumn);
  const colScore = clamp(1 - colDiff * 1.2, 0.1, 1) * 0.14;
  const flashBonus = lureState.flashPulse * 0.1;
  const luckBonus = activeBuff?.buffType === 'bite_rate' ? activeBuff.magnitude * 0.5 : 0;

  return clamp((cadenceMatch + lureMatch + colScore + flashBonus + luckBonus) * lureDef.actionBonus, 0, 1.2);
}

export interface FishStepResult {
  fishes: ActiveFishEntity[];
  triggeredStrikeFish: ActiveFishEntity | null;
}

/**
 * Updates fish shadows with FSM hysteresis (min dwell 0.35s) to prevent flicker.
 */
export function stepFishAI(
  fishes: ActiveFishEntity[],
  lureState: LureState | null,
  lureDef: LureDefinition,
  activeBuff: ActiveBuff | null,
  dtSec: number,
): FishStepResult {
  let triggeredStrikeFish: ActiveFishEntity | null = null;
  const nextFishes: ActiveFishEntity[] = [];

  for (const fish of fishes) {
    const species = getSpeciesById(fish.speciesId);
    if (!species) {
      nextFishes.push(fish);
      continue;
    }

    let nextState = fish.state;
    let nextTimer = fish.stateTimerSec + dtSec;
    let nextInterest = fish.interest;
    let nextX = fish.x;
    let nextDepth = fish.depth;
    let nextVx = fish.vx;
    let nextVDepth = fish.vDepth;
    let nextFacing = fish.facing;

    const minDwellSec = 0.35;

    if (!lureState || lureState.depth < 0.05) {
      // No active lure in water -> calm patrol
      if (nextState !== 'PATROL' && nextTimer >= minDwellSec) {
        nextState = 'PATROL';
        nextTimer = 0;
        nextInterest = 0;
      }
    } else {
      const dx = lureState.x - fish.x;
      const dDepth = lureState.depth - fish.depth;
      const dist = Math.hypot(dx * 0.85, dDepth);
      const detectRadius = 0.38;
      const giveUpRadius = 0.52; // hysteresis exit threshold

      const attraction = computeAttractionScore(fish, species, lureState, lureDef, activeBuff);

      if (nextState === 'PATROL') {
        if (dist <= detectRadius && attraction >= 0.38 && nextTimer >= minDwellSec) {
          nextState = 'CURIOUS';
          nextTimer = 0;
          nextInterest = attraction * 0.4;
        }
      } else if (nextState === 'CURIOUS') {
        nextInterest = clamp(nextInterest + (attraction - 0.32) * dtSec * 1.4, 0, 1);
        if (dist > giveUpRadius && nextTimer >= minDwellSec) {
          nextState = 'PATROL';
          nextTimer = 0;
        } else if (nextInterest >= 0.55 && attraction >= 0.48 && nextTimer >= minDwellSec) {
          nextState = 'CHASE';
          nextTimer = 0;
        }
      } else if (nextState === 'CHASE') {
        nextInterest = clamp(nextInterest + (attraction - 0.35) * dtSec * 1.2, 0, 1);
        if (dist > giveUpRadius || (attraction < 0.25 && nextTimer >= minDwellSec * 2)) {
          nextState = 'SPOOKED';
          nextTimer = 0;
        } else if (dist <= 0.065 && lureState.lastCadence !== null && nextInterest >= 0.6) {
          nextState = 'STRIKE';
          nextTimer = 0;
          if (!triggeredStrikeFish) {
            triggeredStrikeFish = { ...fish, state: 'STRIKE' };
          }
        }
      } else if (nextState === 'SPOOKED') {
        if (nextTimer >= 2.5) {
          nextState = 'PATROL';
          nextTimer = 0;
          nextInterest = 0;
        }
      }

      // Steering per state
      if (nextState === 'CURIOUS' || nextState === 'CHASE') {
        const moveSpeed = nextState === 'CHASE' ? 0.36 : 0.14;
        if (dist > 0.001) {
          nextVx = (dx / dist) * moveSpeed;
          nextVDepth = (dDepth / dist) * moveSpeed;
          if (Math.abs(nextVx) > 0.01) {
            nextFacing = nextVx >= 0 ? 1 : -1;
          }
        }
      } else if (nextState === 'SPOOKED') {
        nextVx = nextFacing * 0.28;
        nextVDepth = 0.12;
      }
    }

    if (nextState === 'PATROL') {
      // Gentle cruising inside species depth zone
      if (Math.abs(nextVx) < 0.03) {
        nextVx = nextFacing * 0.05;
      }
      if (nextX > 0.85) {
        nextX = 0.85;
        nextVx = -Math.abs(nextVx);
        nextFacing = -1;
      } else if (nextX < -0.85) {
        nextX = -0.85;
        nextVx = Math.abs(nextVx);
        nextFacing = 1;
      }

      if (nextDepth < species.depthMin) {
        nextVDepth = Math.abs(nextVDepth) + 0.02;
      } else if (nextDepth > species.depthMax) {
        nextVDepth = -Math.abs(nextVDepth) - 0.02;
      }
    }

    nextX = clamp(nextX + nextVx * dtSec, -0.9, 0.9);
    nextDepth = clamp(nextDepth + nextVDepth * dtSec, 0.06, 0.96);

    nextFishes.push({
      ...fish,
      x: nextX,
      depth: nextDepth,
      vx: nextVx,
      vDepth: nextVDepth,
      facing: nextFacing,
      state: nextState,
      stateTimerSec: nextTimer,
      interest: nextInterest,
    });
  }

  return {
    fishes: nextFishes,
    triggeredStrikeFish,
  };
}
