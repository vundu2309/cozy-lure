import { describe, expect, it } from 'vitest';
import {
  calculateFishSellPrice,
  canAffordRodUpgrade,
  canAffordTankUpgrade,
  canBuyLure,
  canStoreFishInTank,
  cookFromTank,
} from '@/game/simulation/economy';
import type { CaughtFish } from '@/game/simulation/types';

const sampleFish: CaughtFish = {
  uid: 'c1',
  speciesId: 'barramundi',
  mapId: 'map1_forest_lake',
  weightKg: 4.5,
  lengthCm: 65,
  rarity: 'rare',
  caughtAt: '2026-12-16T07:00:00Z',
};

describe('economy', () => {
  it('enforces tank capacity limits per tank level', () => {
    expect(canStoreFishInTank(5, 1)).toBe(true);
    expect(canStoreFishInTank(6, 1)).toBe(false);
    expect(canStoreFishInTank(6, 2)).toBe(true);
  });

  it('calculates sell price and applies active sell bonus buff', () => {
    const base = calculateFishSellPrice(sampleFish, null, 1000);
    const boosted = calculateFishSellPrice(
      sampleFish,
      { recipeId: 'herb_feast', buffType: 'sell_bonus', magnitude: 0.3, expiresAtMs: 5000 },
      1000,
    );
    expect(base).toBeGreaterThan(80);
    expect(boosted).toBeGreaterThan(base);
  });

  it('validates rod, tank, and lure purchases accurately', () => {
    expect(canAffordRodUpgrade(79, 1)).toBe(false);
    expect(canAffordRodUpgrade(80, 1)).toBe(true);
    expect(canAffordRodUpgrade(9999, 5)).toBe(false); // max level

    expect(canAffordTankUpgrade(100, 1)).toBe(true);
    expect(canBuyLure(50, 'soft_frog', ['mini_spoon']).ok).toBe(false);
    expect(canBuyLure(60, 'soft_frog', ['mini_spoon']).ok).toBe(true);
    expect(canBuyLure(500, 'mini_spoon', ['mini_spoon']).ok).toBe(false);
  });

  it('consumes exact fish count when cooking for buff or coins', () => {
    const tank: CaughtFish[] = [
      sampleFish,
      { ...sampleFish, uid: 'c2' },
      { ...sampleFish, uid: 'c3' },
    ];

    const buffCook = cookFromTank('forest_soup', ['c1', 'c2'], tank, 'buff', 1000);
    expect(buffCook.ok).toBe(true);
    expect(buffCook.remainingFish).toHaveLength(1);
    expect(buffCook.newBuff?.buffType).toBe('rare_chance');

    const sellCook = cookFromTank('grilled_fish', ['c3'], buffCook.remainingFish, 'sell', 1000);
    expect(sellCook.ok).toBe(true);
    expect(sellCook.remainingFish).toHaveLength(0);
    expect(sellCook.earnedCoins).toBeGreaterThan(30);
  });
});
