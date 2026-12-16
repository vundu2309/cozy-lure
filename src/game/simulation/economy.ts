import { getSpeciesById } from '@/data/fishSpecies';
import { getLureById } from '@/data/lures';
import { getRecipeById } from '@/data/recipes';
import { getRodStats, getTankStats, ROD_UPGRADES, TANK_UPGRADES } from '@/data/upgrades';
import type { ActiveBuff, CaughtFish, LureId } from '@/game/simulation/types';

export function calculateFishSellPrice(
  fish: CaughtFish,
  activeBuff: ActiveBuff | null,
  nowMs = Date.now(),
): number {
  const sp = getSpeciesById(fish.speciesId);
  if (!sp) return 10;

  const weightSpan = Math.max(0.05, sp.weightMaxKg - sp.weightMinKg);
  const sizeRatio = Math.max(0, Math.min(1, (fish.weightKg - sp.weightMinKg) / weightSpan));
  const sizeMultiplier = 0.85 + sizeRatio * 0.65;

  const buffMultiplier =
    activeBuff && activeBuff.expiresAtMs > nowMs && activeBuff.buffType === 'sell_bonus'
      ? 1 + activeBuff.magnitude
      : 1;

  return Math.max(5, Math.round(sp.basePrice * sizeMultiplier * buffMultiplier));
}

export function canStoreFishInTank(currentCount: number, tankLevel: number): boolean {
  const stats = getTankStats(tankLevel);
  return currentCount < stats.capacity;
}

export function getNextRodUpgradePrice(currentRodLevel: number): number | null {
  const next = ROD_UPGRADES.find((r) => r.level === currentRodLevel + 1);
  return next ? next.price : null;
}

export function getNextTankUpgradePrice(currentTankLevel: number): number | null {
  const next = TANK_UPGRADES.find((t) => t.level === currentTankLevel + 1);
  return next ? next.price : null;
}

export function canAffordRodUpgrade(coins: number, currentRodLevel: number): boolean {
  const price = getNextRodUpgradePrice(currentRodLevel);
  return price !== null && coins >= price;
}

export function canAffordTankUpgrade(coins: number, currentTankLevel: number): boolean {
  const price = getNextTankUpgradePrice(currentTankLevel);
  return price !== null && coins >= price;
}

export function canBuyLure(
  coins: number,
  lureId: LureId,
  unlockedLures: LureId[],
): { ok: boolean; price: number } {
  if (unlockedLures.includes(lureId)) {
    return { ok: false, price: 0 };
  }
  const lure = getLureById(lureId);
  return { ok: coins >= lure.price, price: lure.price };
}

export function cookFromTank(
  recipeId: string,
  selectedFishUids: string[],
  tankFish: CaughtFish[],
  mode: 'buff' | 'sell',
  nowMs = Date.now(),
): {
  ok: boolean;
  remainingFish: CaughtFish[];
  earnedCoins: number;
  newBuff: ActiveBuff | null;
} {
  const recipe = getRecipeById(recipeId);
  if (!recipe || selectedFishUids.length < recipe.fishRequired) {
    return { ok: false, remainingFish: tankFish, earnedCoins: 0, newBuff: null };
  }

  const uidSet = new Set(selectedFishUids.slice(0, recipe.fishRequired));
  const matchedCount = tankFish.filter((f) => uidSet.has(f.uid)).length;
  if (matchedCount < recipe.fishRequired) {
    return { ok: false, remainingFish: tankFish, earnedCoins: 0, newBuff: null };
  }

  const remainingFish = tankFish.filter((f) => !uidSet.has(f.uid));

  if (mode === 'sell') {
    return {
      ok: true,
      remainingFish,
      earnedCoins: recipe.directSellCoins,
      newBuff: null,
    };
  }

  return {
    ok: true,
    remainingFish,
    earnedCoins: 0,
    newBuff: {
      recipeId: recipe.id,
      buffType: recipe.buffType,
      magnitude: recipe.buffMagnitude,
      expiresAtMs: nowMs + recipe.durationSec * 1000,
    },
  };
}

export function getRodPowerSummary(rodLevel: number): { powerPct: number; controlPct: number } {
  const rod = getRodStats(rodLevel);
  return {
    powerPct: Math.round((rod.castPower / 1.12) * 100),
    controlPct: Math.round((rod.control / 1.68) * 100),
  };
}
