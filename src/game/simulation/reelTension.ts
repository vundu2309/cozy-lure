import { getSpeciesById } from '@/data/fishSpecies';
import { getRodStats } from '@/data/upgrades';
import { clamp } from '@/game/simulation/castPhysics';
import type { CaughtFish, ReelState } from '@/game/simulation/types';

export function createReelState(speciesId: string, startDepth: number): ReelState {
  const sp = getSpeciesById(speciesId);
  const rarityFactor =
    sp?.rarity === 'epic'
      ? 1.25
      : sp?.rarity === 'rare'
        ? 1.12
        : sp?.rarity === 'uncommon'
          ? 1.0
          : 0.85;

  return {
    speciesId,
    fishDistance: clamp(startDepth, 0.16, 0.96),
    tension: 0.3,
    stamina: clamp(0.6 * rarityFactor, 0.45, 1.0),
    biteWindowSec: 2.5,
    lastStrikeWeightMultiplier: 0.5,
  };
}

export interface ReelStepResult {
  reel: ReelState;
  outcome: 'reeling' | 'landed' | 'escaped';
}

export function stepReel(
  reel: ReelState,
  isPullingDown: boolean,
  rodLevel: number,
  dtSec: number,
): ReelStepResult {
  const rod = getRodStats(rodLevel);
  const pullPower = 0.28 * rod.control;
  const fightPull = 0.08 * (1 + reel.stamina * 0.4);

  let nextTension = reel.tension;
  let nextDistance = reel.fishDistance;
  const nextStamina = Math.max(0.15, reel.stamina - dtSec * (isPullingDown ? 0.12 : 0.04));

  if (isPullingDown) {
    nextTension = clamp(nextTension + dtSec * (0.45 / rod.control), 0, 1);
    nextDistance = clamp(nextDistance - dtSec * pullPower, 0, 1);
  } else {
    nextTension = clamp(nextTension - dtSec * 0.42, 0, 1);
    nextDistance = clamp(nextDistance + dtSec * fightPull * 0.35, 0, 1.05);
  }

  if (nextTension >= 0.98) {
    return {
      reel: { ...reel, tension: 1, fishDistance: nextDistance, stamina: nextStamina },
      outcome: 'escaped',
    };
  }

  if (nextDistance <= 0.04) {
    return {
      reel: { ...reel, tension: nextTension, fishDistance: 0, stamina: nextStamina },
      outcome: 'landed',
    };
  }

  return {
    reel: {
      ...reel,
      tension: nextTension,
      fishDistance: nextDistance,
      stamina: nextStamina,
    },
    outcome: 'reeling',
  };
}

export function rollCaughtFish(
  speciesId: string,
  mapId: string,
  rng: () => number = Math.random,
  nowIso: string = new Date().toISOString(),
): CaughtFish {
  const sp = getSpeciesById(speciesId);
  if (!sp) {
    throw new Error(`Unknown fish species: ${speciesId}`);
  }

  const sizeRoll = clamp((rng() + rng()) * 0.5, 0, 1); // bell-like cozy distribution
  const weightKg = Number(
    (sp.weightMinKg + sizeRoll * (sp.weightMaxKg - sp.weightMinKg)).toFixed(2),
  );
  const lengthCm = Math.round(
    sp.lengthMinCm + sizeRoll * (sp.lengthMaxCm - sp.lengthMinCm),
  );

  return {
    uid: `catch_${Date.now()}_${Math.floor(rng() * 1e6)}`,
    speciesId: sp.id,
    mapId,
    weightKg,
    lengthCm,
    rarity: sp.rarity,
    caughtAt: nowIso,
  };
}
